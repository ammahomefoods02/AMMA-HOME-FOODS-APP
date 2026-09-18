from datetime import datetime, timezone
import random
from bson import ObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse
import os
from motor.motor_asyncio import AsyncIOMotorClient

from config import settings
from middleware.auth_middleware import get_current_user
from models import OrderCreate, RazorpayVerify
from utils.razorpay_handler import create_order as create_razorpay_order, verify_signature
from utils.invoice_generator import create_order_pdfs, INVOICE_DIR
from utils.notification_service import order_notifications
from utils.shiprocket_service import create_shiprocket_order, assign_shiprocket_awb

router = APIRouter(prefix="/orders", tags=["orders"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def utc_now():
    return datetime.now(timezone.utc)


def order_number():
    return "AHP" + datetime.now(timezone.utc).strftime("%y%m%d") + str(random.randint(1000, 9999))


def serialize_order(order: dict):
    if order and "_id" in order:
        order["_id"] = str(order["_id"])
    return order


def user_name(user):
    return user.get("full_name") or user.get("name") or user.get("email") or "Customer"


async def price_and_enrich_items(items):
    enriched = []
    total = 0
    for requested in items:
        product = await db.products.find_one({"id": requested.product_id, "is_active": True})
        if not product:
            raise HTTPException(400, f"Product not available: {requested.product_id}")
        variants = product.get("variants") or []
        variant = next((v for v in variants if str(v.get("weight")) == str(requested.weight)), None)
        if not variant:
            raise HTTPException(400, f"Variant not available: {product.get('name', requested.product_id)} / {requested.weight}")
        official_price = int(variant.get("price") or 0)
        if official_price <= 0:
            raise HTTPException(400, "Invalid product price")
        qty = int(requested.quantity)
        line = official_price * qty
        total += line
        enriched.append({
            "product_id": product.get("id", requested.product_id),
            "name": product.get("name", requested.product_id),
            "image": product.get("image", ""),
            "weight": requested.weight,
            "price": official_price,
            "quantity": qty,
            "qty": qty,
            "total": line,
        })
    return enriched, total


async def create_shipment_for_order(order_id):
    order = await db.orders.find_one({"_id": order_id})
    if not order or order.get("shiprocket_order_id") or order.get("shipment_id"):
        return order
    try:
        response = create_shiprocket_order(order)
        if not response:
            return order
        shiprocket_order_id = response.get("order_id") or response.get("id")
        shipment_id = response.get("shipment_id") or response.get("shipmentId")
        awb = response.get("awb_code") or response.get("awb") or ""
        courier = response.get("courier_name") or response.get("courier") or ""
        awb_response = None
        if shipment_id and not awb:
            awb_response = assign_shiprocket_awb(shipment_id)
            if isinstance(awb_response, dict) and awb_response.get("success") is not False:
                data = awb_response.get("response") if isinstance(awb_response.get("response"), dict) else awb_response
                awb = data.get("awb_code") or data.get("awb") or awb
                courier = data.get("courier_name") or data.get("courier") or courier
        fields = {"shiprocket_response": response, "delivery_provider": "shiprocket"}
        if shiprocket_order_id: fields["shiprocket_order_id"] = str(shiprocket_order_id)
        if shipment_id: fields["shipment_id"] = str(shipment_id)
        if awb: fields["awb_code"] = str(awb)
        if courier: fields["courier_name"] = str(courier)
        if awb_response is not None: fields["shiprocket_awb_response"] = awb_response
        await db.orders.update_one({"_id": order_id}, {"$set": fields})
        return await db.orders.find_one({"_id": order_id})
    except Exception as exc:
        print("[order] Shiprocket error:", exc)
        return order


async def finalize_order(order_id, background_tasks: BackgroundTasks):
    order = await db.orders.find_one({"_id": order_id})
    if not order:
        return None
    order = await create_shipment_for_order(order_id) or order
    if not order.get("invoices"):
        try:
            pdfs = create_order_pdfs(order)
            await db.orders.update_one({"_id": order_id}, {"$set": {"invoices": pdfs, "invoice": pdfs.get("invoice")}})
            order["invoices"] = pdfs; order["invoice"] = pdfs.get("invoice")
        except Exception as exc:
            print("[order] PDF error:", exc)
    # Notifications are non-critical; never fail a paid/confirmed order because a provider is down.
    if not order.get("notifications", {}).get("order_attempted"):
        background_tasks.add_task(_send_order_notifications, order_id, order)
        await db.orders.update_one({"_id": order_id}, {"$set": {"notifications.order_attempted": True}})
    return order


async def _send_order_notifications(order_id, order):
    try:
        result = order_notifications(order, order.get("invoices"))
        await db.orders.update_one({"_id": order_id}, {"$set": {"notifications.order_result": result, "notifications.order_sent_at": utc_now()}})
        print("[order] notifications:", order.get("order_number"), result)
    except Exception as exc:
        await db.orders.update_one({"_id": order_id}, {"$set": {"notifications.order_error": str(exc)}})
        print("[order] notification error:", exc)


@router.post("")
async def place_order(body: OrderCreate, background_tasks: BackgroundTasks, user: dict = Depends(get_current_user)):
    items, subtotal = await price_and_enrich_items(body.items)
    payment_method = body.payment_method.lower()
    order_no = order_number()
    user_id = str(user["sub"])
    customer = await db.users.find_one({"_id": ObjectId(user_id)}) if ObjectId.is_valid(user_id) else None
    email = str((customer or {}).get("email") or user.get("email") or "").lower()
    delivery_fee = 40
    total = subtotal + delivery_fee
    now = utc_now()
    doc = {
        "source": "app",
        "user_id": user_id,
        "email": email,
        "order_number": order_no,
        "order_id": order_no,
        "name": body.shipping.name,
        "phone": body.shipping.phone,
        "address": body.shipping.address,
        "city": body.shipping.city,
        "pincode": body.shipping.pincode,
        "payment": "COD" if payment_method == "cod" else "Razorpay",
        "payment_method": payment_method,
        "payment_status": "pending",
        "status": "confirmed" if payment_method == "cod" else "pending",
        "items": items,
        "total": total,
        "total_amount": total,
        "subtotal": subtotal,
        "delivery_fee": delivery_fee,
        "shipping": body.shipping.model_dump(),
        "notes": body.notes or "",
        "created_at": now,
        "updated_at": now,
        "date": now,
    }
    if payment_method == "razorpay":
        razorpay_order = create_razorpay_order(total, order_no)
        if not razorpay_order:
            raise HTTPException(503, "Razorpay is not configured or unavailable")
        doc["razorpay_order_id"] = razorpay_order["id"]
    result = await db.orders.insert_one(doc)
    order_id = result.inserted_id
    await db.cart.delete_many({"user_id": user_id})

    if payment_method == "cod":
        order = await finalize_order(order_id, background_tasks)
    else:
        order = await db.orders.find_one({"_id": order_id})

    return {
        "id": str(order_id), "order_number": order_no,
        "razorpay_order_id": doc.get("razorpay_order_id"),
        "key_id": settings.RAZORPAY_KEY_ID if payment_method == "razorpay" else None,
        "total_amount": total,
    }


@router.get("")
async def my_orders(user: dict = Depends(get_current_user)):
    result = []
    async for order in db.orders.find({"user_id": str(user["sub"])}).sort("created_at", -1):
        result.append(serialize_order(order))
    return result


@router.get("/{order_id}")
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(order_id): raise HTTPException(400, "Invalid order ID")
    order = await db.orders.find_one({"_id": ObjectId(order_id), "user_id": str(user["sub"])})
    if not order: raise HTTPException(404, "Order not found")
    return serialize_order(order)


@router.get("/{order_id}/invoice/{kind}")
async def customer_invoice(order_id: str, kind: str, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(order_id) or kind not in {"invoice", "summary"}:
        raise HTTPException(400, "Invalid invoice request")
    order = await db.orders.find_one({"_id": ObjectId(order_id), "user_id": str(user["sub"])})
    if not order:
        raise HTTPException(404, "Order not found")
    file_name = (order.get("invoices") or {}).get(kind) or order.get("invoice")
    if not file_name:
        raise HTTPException(404, "Invoice not generated")
    path = os.path.join(INVOICE_DIR, os.path.basename(str(file_name)))
    if not os.path.isfile(path):
        raise HTTPException(404, "Invoice file not found")
    return FileResponse(path, media_type="application/pdf", filename=os.path.basename(path))


@router.post("/verify-payment")
async def verify_payment(body: RazorpayVerify, background_tasks: BackgroundTasks, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(body.order_id): raise HTTPException(400, "Invalid order ID")
    oid = ObjectId(body.order_id)
    order = await db.orders.find_one({"_id": oid, "user_id": str(user["sub"])})
    if not order: raise HTTPException(404, "Order not found")
    if order.get("payment_status") == "paid":
        return {"verified": True, "already_processed": True}
    if order.get("razorpay_order_id") != body.razorpay_order_id:
        raise HTTPException(400, "Razorpay order mismatch")
    verified = verify_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature)
    if not verified:
        await db.orders.update_one({"_id": oid}, {"$set": {"payment_status": "failed", "updated_at": utc_now()}})
        raise HTTPException(400, "Payment verification failed")
    await db.orders.update_one({"_id": oid}, {"$set": {
        "razorpay_payment_id": body.razorpay_payment_id,
        "payment_status": "paid", "status": "confirmed", "updated_at": utc_now(),
    }})
    await finalize_order(oid, background_tasks)
    return {"verified": True}

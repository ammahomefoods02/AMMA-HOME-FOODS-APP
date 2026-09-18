from datetime import datetime, timezone
import os
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from motor.motor_asyncio import AsyncIOMotorClient

from config import settings
from middleware.admin_middleware import get_admin_user
from models import AdminNotification, DeliveryAssignment, DeliveryBoyCreate, OrderStatusUpdate
from utils.email_service import send_email, send_status_email
from utils.sms_service import send_sms
from utils.whatsapp_service import send_tracking_whatsapp
from utils.invoice_generator import create_order_pdfs, INVOICE_DIR

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(get_admin_user)])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def serialize(doc):
    if not doc: return doc
    if "_id" in doc: doc["_id"] = str(doc["_id"])
    return doc


@router.get("/orders")
async def all_orders():
    items = []
    async for o in db.orders.find().sort("created_at", -1): items.append(serialize(o))
    return items


@router.get("/orders/{order_id}")
async def one_order(order_id: str):
    if not ObjectId.is_valid(order_id): raise HTTPException(400, "Invalid order ID")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order: raise HTTPException(404, "Order not found")
    return serialize(order)


@router.put("/orders/{order_id}/status")
async def update_status(order_id: str, body: OrderStatusUpdate):
    if not ObjectId.is_valid(order_id): raise HTTPException(400, "Invalid order ID")
    now = datetime.now(timezone.utc)
    update = {"status": body.status, "updated_at": now}
    if body.status == "out_for_delivery": update["out_for_delivery_at"] = now
    if body.status == "delivered": update["delivered_at"] = now
    result = await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": update})
    if result.matched_count == 0: raise HTTPException(404, "Order not found")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    email = order.get("email") or ""
    if email:
        send_status_email(email, order.get("name") or order.get("shipping", {}).get("name") or "Customer", order.get("order_number") or order.get("order_id"), body.status)
    if body.status in {"out_for_delivery", "delivered"}:
        shipping = order.get("shipping") or {}
        send_tracking_whatsapp(shipping.get("phone") or order.get("phone"), shipping.get("name") or order.get("name") or "Customer", body.status, order.get("awb_code", ""), order.get("courier_name", ""))
    return {"ok": True}


@router.get("/contacts")
async def all_contacts():
    items = []
    async for c in db.contacts.find().sort("created_at", -1): items.append(serialize(c))
    return items


@router.get("/products")
async def all_products():
    items = []
    async for p in db.products.find().sort("name", 1): items.append(serialize(p))
    return items


@router.get("/customers")
async def customers():
    items = []
    async for user in db.users.find({}, {"password": 0}).sort("created_at", -1): items.append(serialize(user))
    return items


@router.get("/delivery-boys")
async def delivery_boys():
    items = []
    async for boy in db.delivery_boys.find().sort("name", 1): items.append(serialize(boy))
    return items


@router.post("/delivery-boys")
async def create_delivery_boy(body: DeliveryBoyCreate):
    existing = await db.delivery_boys.find_one({"phone": body.phone})
    if existing: raise HTTPException(409, "Delivery boy phone already exists")
    doc = body.model_dump(); doc["created_at"] = datetime.now(timezone.utc); doc["updated_at"] = datetime.now(timezone.utc)
    result = await db.delivery_boys.insert_one(doc); doc["_id"] = str(result.inserted_id)
    return doc


@router.put("/delivery-boys/{boy_id}")
async def update_delivery_boy(boy_id: str, body: DeliveryBoyCreate):
    if not ObjectId.is_valid(boy_id): raise HTTPException(400, "Invalid delivery boy ID")
    result = await db.delivery_boys.update_one({"_id": ObjectId(boy_id)}, {"$set": {**body.model_dump(), "updated_at": datetime.now(timezone.utc)}})
    if result.matched_count == 0: raise HTTPException(404, "Delivery boy not found")
    return {"ok": True}


@router.put("/orders/{order_id}/delivery")
async def assign_delivery(order_id: str, body: DeliveryAssignment):
    if not ObjectId.is_valid(order_id): raise HTTPException(400, "Invalid order ID")
    fields = body.model_dump()
    if body.delivery_boy_id and ObjectId.is_valid(body.delivery_boy_id):
        boy = await db.delivery_boys.find_one({"_id": ObjectId(body.delivery_boy_id)})
        if boy:
            fields.update({"delivery_boy_name": boy.get("name", ""), "delivery_boy_phone": boy.get("phone", ""), "delivery_vehicle": boy.get("vehicle", "")})
    fields["status"] = "confirmed" if not fields.get("delivery_boy_name") else "packed"
    fields["assigned_at"] = datetime.now(timezone.utc)
    fields["updated_at"] = datetime.now(timezone.utc)
    result = await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": fields})
    if result.matched_count == 0: raise HTTPException(404, "Order not found")
    return {"ok": True}


@router.post("/orders/{order_id}/invoice")
async def regenerate_invoice(order_id: str):
    if not ObjectId.is_valid(order_id): raise HTTPException(400, "Invalid order ID")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order: raise HTTPException(404, "Order not found")
    pdfs = create_order_pdfs(order)
    await db.orders.update_one({"_id": order["_id"]}, {"$set": {"invoices": pdfs, "invoice": pdfs["invoice"]}})
    return {"ok": True, "invoices": pdfs}


@router.get("/orders/{order_id}/invoice/{kind}")
async def download_invoice(order_id: str, kind: str):
    if not ObjectId.is_valid(order_id) or kind not in {"invoice", "summary"}: raise HTTPException(400, "Invalid invoice request")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order: raise HTTPException(404, "Order not found")
    file_name = (order.get("invoices") or {}).get(kind) or order.get("invoice")
    if not file_name: raise HTTPException(404, "Invoice not generated")
    path = os.path.join(INVOICE_DIR, os.path.basename(str(file_name)))
    if not os.path.isfile(path): raise HTTPException(404, "Invoice file not found")
    return FileResponse(path, media_type="application/pdf", filename=os.path.basename(path))


@router.post("/orders/{order_id}/notify")
async def notify_order(order_id: str, body: AdminNotification):
    if not ObjectId.is_valid(order_id): raise HTTPException(400, "Invalid order ID")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order: raise HTTPException(404, "Order not found")
    shipping = order.get("shipping") or {}; phone = shipping.get("phone") or order.get("phone") or ""; email = order.get("email") or ""
    name = shipping.get("name") or order.get("name") or "Customer"; number = order.get("order_number") or order.get("order_id")
    if body.channel == "email":
        ok = send_email(email, f"Order {number} - Amma Home Foods", body.message or f"Your order {number} is {order.get('status')}." )
    elif body.channel == "sms":
        ok = send_sms(phone, body.message or f"Amma Home Foods: Order {number} status {order.get('status')}.")
    else:
        ok = send_tracking_whatsapp(phone, name, body.message or str(order.get("status") or "Update"), order.get("awb_code", ""), order.get("courier_name", ""))
    return {"ok": bool(ok), "channel": body.channel}


@router.get("/stats")
async def stats():
    paid_total = 0
    async for o in db.orders.find({"payment_status": "paid"}, {"total_amount": 1, "total": 1}):
        paid_total += float(o.get("total_amount") or o.get("total") or 0)
    return {
        "total_orders": await db.orders.count_documents({}),
        "total_users": await db.users.count_documents({}),
        "total_products": await db.products.count_documents({}),
        "total_revenue": paid_total,
    }

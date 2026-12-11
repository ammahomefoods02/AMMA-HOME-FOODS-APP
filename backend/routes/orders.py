from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import random
import razorpay

from models import OrderCreate, RazorpayVerify
from middleware.auth_middleware import get_current_user
from utils.razorpay_handler import create_order, verify_signature
from config import settings

router = APIRouter(prefix="/orders", tags=["orders"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def utc_now():
    return datetime.now(timezone.utc)


def order_number():
    return "AHF-" + utc_now().strftime("%Y%m%d") + "-" + f"{random.randrange(0, 0xFFFFFF):06X}"


def _user_oid(user: dict) -> ObjectId:
    value = str(user.get("sub") or "")
    if not ObjectId.is_valid(value):
        raise HTTPException(401, "Invalid account identity")
    return ObjectId(value)


def _user_name(user: dict, record: dict) -> str:
    return str(record.get("name") or record.get("full_name") or user.get("name") or user.get("full_name") or user.get("email") or "Customer")


def _product_variants(product: dict) -> list:
    variants = product.get("variants") if isinstance(product.get("variants"), list) else []
    by_weight = {str(v.get("weight")): v for v in variants if isinstance(v, dict) and v.get("weight")}
    prices = product.get("prices") or []
    if isinstance(prices, dict):
        prices = [{"weight": key, "price": value} for key, value in prices.items()]
    if isinstance(prices, list) and prices:
        result = []
        seen = set()
        for row in prices:
            if not isinstance(row, dict):
                continue
            weight = str(row.get("weight") or "").strip()
            if not weight or weight in seen:
                continue
            seen.add(weight)
            old = by_weight.get(weight, {})
            result.append({**old, "weight": weight, "price": float(row.get("price", old.get("price", 0)) or 0), "regular_price": float(old.get("regular_price", 0) or 0)})
        return result
    return variants


def _variant_price(product: dict, variant: dict) -> dict:
    base = max(0.0, float(variant.get("price", 0) or 0))
    regular = max(0.0, float(variant.get("regular_price", 0) or 0))
    # Apply an offer only when its configured window is active and regular price is higher.
    live = bool(product.get("offer_active"))
    start = product.get("offer_start_at")
    end = product.get("offer_end_at")
    now = utc_now()
    try:
        if start:
            dt = datetime.fromisoformat(str(start).replace("Z", "+00:00"))
            live = live and (dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt) <= now
        if end:
            dt = datetime.fromisoformat(str(end).replace("Z", "+00:00"))
            live = live and (dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt) >= now
    except ValueError:
        live = False
    offered = live and regular > base
    effective = base
    if product.get("offer_active") and regular > base and not live:
        effective = regular
    elif not offered:
        regular = effective
    return {
        "price": round(effective, 2),
        "regular_price": round(regular if offered or (product.get("offer_active") and regular > effective) else effective, 2),
        "offer_applied": offered,
        "discount": round(max(0, regular - effective), 2) if offered else 0,
        "offer_label": str(product.get("offer_label") or "Offer") if offered else "",
    }


def _json_order(order: dict) -> dict:
    if not order:
        return order
    result = dict(order)
    result["_id"] = str(result["_id"])
    if isinstance(result.get("user_id"), ObjectId):
        result["user_id"] = str(result["user_id"])
    for item in result.get("items", []):
        if isinstance(item.get("product_id"), ObjectId):
            item["product_id"] = str(item["product_id"])
    return result


@router.post("")
async def place_order(body: OrderCreate, user: dict = Depends(get_current_user)):
    user_id = _user_oid(user)
    account = await db.users.find_one({"_id": user_id})
    if not account:
        raise HTTPException(401, "Customer account not found")

    if not body.items:
        raise HTTPException(400, "Cart is empty")

    items = []
    subtotal = 0.0
    regular_subtotal = 0.0
    product_discount = 0.0

    for item in body.items:
        if not ObjectId.is_valid(item.product_id):
            raise HTTPException(400, "Invalid product ID")
        product_id = ObjectId(item.product_id)
        product = await db.products.find_one({"_id": product_id, "is_active": True})
        if not product:
            raise HTTPException(400, "Product unavailable")
        variant = next((v for v in _product_variants(product) if str(v.get("weight", "")).strip() == str(item.weight).strip()), None)
        if not variant:
            raise HTTPException(400, f"Pack size unavailable: {product.get('name', 'Product')} {item.weight}")
        pricing = _variant_price(product, variant)
        price = float(pricing["price"])
        regular = float(pricing["regular_price"])
        discount = max(0.0, regular - price) * item.quantity if pricing["offer_applied"] else 0.0
        items.append({
            "product_id": product_id,
            "name": str(product.get("name") or "Product"),
            "weight": str(item.weight),
            "quantity": item.quantity,
            "price": price,
            "regular_price": regular,
            "product_discount": round(discount, 2),
            "offer_applied": pricing["offer_applied"],
            "offer_label": pricing["offer_label"],
        })
        subtotal += price * item.quantity
        regular_subtotal += regular * item.quantity
        product_discount += discount

    delivery_settings = await db.settings.find_one({"key": "delivery"}) or {"enabled": False, "charge": 0}
    delivery = float(delivery_settings.get("charge", 0) or 0) if delivery_settings.get("enabled", False) else 0.0

    coupon_code = ""
    coupon_snapshot = None
    coupon_discount = 0.0
    if body.notes and body.notes.strip().lower().startswith("coupon:"):
        coupon_code = body.notes.split(":", 1)[1].strip().upper()
    # Coupon support is intentionally not inferred from client totals. Checkout's existing
    # request model has no coupon field; a later UI/API change can pass coupon_code explicitly.

    shipping = body.shipping.model_dump()
    customer_name = _user_name(user, account)
    phone = str(account.get("phone") or "").strip()
    if not phone:
        raise HTTPException(400, "Add a valid mobile number to your account before placing an order")
    shipping["name"] = customer_name
    shipping["phone"] = phone
    if not shipping.get("address") or not shipping.get("city") or not shipping.get("pincode"):
        raise HTTPException(400, "Complete delivery address required")

    total = max(0.0, subtotal - coupon_discount + delivery)
    method = str(body.payment_method).strip().lower()
    if method not in {"cod", "razorpay"}:
        raise HTTPException(400, "Invalid payment method")

    now = utc_now()
    status = "pending" if method == "cod" else "payment_pending"
    doc = {
        "order_number": order_number(),
        "user_id": user_id,
        "customer_name": customer_name,
        "email": str(account.get("email") or "").strip().lower(),
        "phone": phone,
        "shipping": shipping,
        "items": items,
        "subtotal": round(subtotal, 2),
        "regular_subtotal": round(regular_subtotal, 2),
        "product_discount": round(product_discount, 2),
        "delivery_charge": round(delivery, 2),
        "discount": round(coupon_discount, 2),
        "coupon": coupon_snapshot,
        "total": round(total, 2),
        "payment_method": method,
        "payment_status": "pending" if method == "cod" else "payment_pending",
        "payment_created_at": now if method == "razorpay" else None,
        "payment_verified_at": None,
        "cod_collected_at": None,
        "status": status,
        "notes": body.notes or "",
        "created_at": now,
        "updated_at": now,
        "status_history": [{"status": status, "at": now, "source": "order_created"}],
    }

    if method == "razorpay":
        razorpay_order = create_order(int(round(total)), doc["order_number"])
        if not razorpay_order:
            raise HTTPException(503, "Online payment is currently unavailable")
        doc["razorpay_order_id"] = razorpay_order["id"]

    result = await db.orders.insert_one(doc)
    # The website handles shipment creation manually from its admin workflow.
    # Do not auto-create a Shiprocket shipment from the app.
    try:
        await db.cart.delete_many({"user_id": str(user_id)})
    except Exception:
        pass

    return {
        "id": str(result.inserted_id),
        "order_number": doc["order_number"],
        "amount": int(round(total * 100)),
        "currency": "INR",
        "razorpay_order_id": doc.get("razorpay_order_id"),
        "key_id": settings.RAZORPAY_KEY_ID if method == "razorpay" else None,
        "status": status,
    }


@router.get("")
async def my_orders(user: dict = Depends(get_current_user)):
    user_id = _user_oid(user)
    email = str(user.get("email") or "").strip().lower()
    query = {"$or": [{"user_id": user_id}, {"user_id": str(user_id)}, {"email": email}]}
    orders = []
    async for order in db.orders.find(query).sort("created_at", -1):
        orders.append(_json_order(order))
    return orders


@router.get("/{order_id}")
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(order_id):
        raise HTTPException(400, "Invalid order ID")
    user_id = _user_oid(user)
    email = str(user.get("email") or "").strip().lower()
    order = await db.orders.find_one({
        "_id": ObjectId(order_id),
        "$or": [{"user_id": user_id}, {"user_id": str(user_id)}, {"email": email}],
    })
    if not order:
        raise HTTPException(404, "Order not found")
    return _json_order(order)


@router.post("/verify-payment")
async def verify_payment(body: RazorpayVerify, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(body.order_id):
        raise HTTPException(400, "Invalid order ID")
    user_id = _user_oid(user)
    order = await db.orders.find_one({"_id": ObjectId(body.order_id), "user_id": user_id})
    if not order:
        raise HTTPException(404, "Order not found")
    if order.get("payment_method") != "razorpay" or order.get("payment_status") != "payment_pending":
        raise HTTPException(409, "This order is not awaiting online payment")
    if body.razorpay_order_id != order.get("razorpay_order_id"):
        raise HTTPException(400, "Razorpay order mismatch")
    if not verify_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature):
        raise HTTPException(400, "Payment signature verification failed")

    client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
    try:
        payment = client.payment.fetch(body.razorpay_payment_id)
    except Exception:
        raise HTTPException(502, "Unable to confirm payment with Razorpay; order remains pending verification")
    expected = int(round(float(order.get("total", 0)) * 100))
    if payment.get("order_id") != body.razorpay_order_id or int(payment.get("amount", 0)) != expected or payment.get("status") != "captured":
        raise HTTPException(400, "Payment amount or capture status does not match this order")

    now = utc_now()
    await db.orders.update_one(
        {"_id": order["_id"], "user_id": user_id, "payment_status": "payment_pending"},
        {
            "$set": {
                "razorpay_payment_id": body.razorpay_payment_id,
                "payment_status": "paid",
                "payment_verified_at": now,
                "status": "confirmed",
                "updated_at": now,
            },
            "$push": {"status_history": {"status": "confirmed", "at": now, "source": "razorpay_verified"}},
        },
    )
    return {"verified": True}

from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import re
from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import random
import razorpay

from models import OrderCreate, RazorpayVerify
from middleware.auth_middleware import get_current_user
from utils.razorpay_handler import create_order, verify_signature
from utils.invoice_generator import create_order_pdfs
from utils.email_service import send_order_email_with_pdfs
from utils.admin_order_alert import send_admin_order_alert
from utils.whatsapp_service import send_order_whatsapp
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


def _normalize_indian_mobile(phone: str) -> str:
    digits = re.sub(r"\\D", "", str(phone or ""))
    if digits.startswith("91") and len(digits) == 12:
        return digits
    if len(digits) == 10 and digits[0] in "6789":
        return "91" + digits
    return ""


def _user_name(user: dict, record: dict) -> str:
    return str(record.get("name") or record.get("full_name") or user.get("name") or user.get("full_name") or user.get("email") or "Customer")


def _product_variants(product: dict) -> list:
    """Mirror the website's canonical prices/legacy variants resolution."""
    existing = {
        str(v.get("weight")): v
        for v in (product or {}).get("variants", [])
        if isinstance(v, dict) and v.get("weight")
    }
    source = (product or {}).get("prices") or []
    if isinstance(source, dict):
        source = [{"weight": key, "price": value} for key, value in source.items()]
    if isinstance(source, list) and source:
        result = []
        seen = set()
        for row in source:
            if not isinstance(row, dict):
                continue
            weight = str(row.get("weight") or "").strip()
            if not weight or weight in seen:
                continue
            seen.add(weight)
            old = existing.get(weight, {})
            result.append({
                **old,
                "weight": weight,
                "price": float(row.get("price", old.get("price", 0)) or 0),
                "regular_price": float(old.get("regular_price", 0) or 0),
            })
        return result
    return list((product or {}).get("variants", []))


def _parse_offer_datetime(value):
    if not value:
        return None
    try:
        raw = str(value).strip().replace("Z", "+00:00")
        parsed = datetime.fromisoformat(raw)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=ZoneInfo("Asia/Kolkata"))
        return parsed.astimezone(timezone.utc)
    except Exception:
        return None


def _product_offer_is_live(product: dict, at=None) -> bool:
    if not product or not bool(product.get("offer_active")):
        return False
    at = at or utc_now()
    starts = _parse_offer_datetime(product.get("offer_start_at"))
    ends = _parse_offer_datetime(product.get("offer_end_at"))
    if starts and at < starts:
        return False
    if ends and at > ends:
        return False
    return True


def _variant_price(product: dict, variant: dict) -> dict:
    """Mirror the website's authoritative offer pricing calculation."""
    base = max(0.0, float(variant.get("price", 0) or 0))
    reference = max(0.0, float(variant.get("regular_price", 0) or 0))
    live = _product_offer_is_live(product)
    valid_offer = live and reference > base
    if product.get("offer_active") and reference > 0 and not live:
        effective = reference
    elif valid_offer:
        effective = base
    else:
        effective = base
        reference = base
    return {
        "price": round(effective, 2),
        "regular_price": round(reference if valid_offer or (product.get("offer_active") and reference > base) else effective, 2),
        "offer_applied": bool(valid_offer),
        "discount": round(max(0.0, reference - effective), 2) if valid_offer else 0.0,
        "discount_percent": round((reference - effective) * 100 / reference) if valid_offer and reference else 0,
        "offer_label": str(product.get("offer_label") or "Festival Offer") if valid_offer else "",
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


def _notify_order(order: dict, payment_status: str) -> None:
    """Send app-side confirmations because website background jobs do not run for app API writes."""
    email = str(order.get("email") or "").strip()
    customer = str(order.get("customer_name") or "Customer")
    order_no = str(order.get("order_number") or "")
    total = float(order.get("total") or 0)
    shipping = order.get("shipping") or {}
    address = ", ".join(str(v) for v in (
        shipping.get("address"), shipping.get("city"),
        shipping.get("state"), shipping.get("pincode")
    ) if v)
    pdfs = None
    try:
        pdfs = create_order_pdfs(order)
        if pdfs:
            send_order_email_with_pdfs(
                email, customer, order_no, int(round(total)),
                order.get("items") or [], address,
                str(order.get("payment_method") or "cod"),
                payment_status, pdfs,
            )
    except Exception as exc:
        print("ORDER EMAIL/INVOICE ERROR:", exc)
    try:
        send_admin_order_alert(
            order_number=order_no,
            customer_name=customer,
            customer_email=email,
            customer_phone=str(order.get("phone") or shipping.get("phone") or ""),
            total_amount=total,
            payment_method=str(order.get("payment_method") or "cod"),
            payment_status=payment_status,
            shipping=shipping,
            items=order.get("items") or [],
        )
    except Exception as exc:
        print("ADMIN ORDER ALERT ERROR:", exc)
    try:
        send_order_whatsapp(order)
    except Exception as exc:
        print("ORDER WHATSAPP ERROR:", exc)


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

    coupon_code = str(body.coupon_code or "").strip().upper()
    coupon_snapshot = None
    coupon_discount = 0.0
    if coupon_code:
        coupon = await db.coupons.find_one({"code": coupon_code, "active": True})
        if not coupon:
            raise HTTPException(400, "Coupon not found or inactive")
        if subtotal < float(coupon.get("min_subtotal", 0) or 0):
            raise HTTPException(400, f"Minimum order value is ₹{float(coupon.get('min_subtotal', 0) or 0):.0f}")
        if int(coupon.get("used_count", 0) or 0) >= int(coupon.get("max_uses", 1)):
            raise HTTPException(400, "Coupon usage limit reached")
        now_text = utc_now().isoformat()
        if coupon.get("starts_at") and str(coupon["starts_at"]) > now_text:
            raise HTTPException(400, "Coupon is not active yet")
        if coupon.get("ends_at") and str(coupon["ends_at"]) < now_text:
            raise HTTPException(400, "Coupon has expired")
        value = float(coupon.get("discount_value", 0) or 0)
        if coupon.get("discount_type") == "percent":
            coupon_discount = subtotal * value / 100
        else:
            coupon_discount = value
        if coupon.get("max_discount") is not None:
            coupon_discount = min(coupon_discount, float(coupon["max_discount"]))
        coupon_discount = min(coupon_discount, subtotal)
        coupon_snapshot = {
            "code": coupon_code,
            "discount": round(coupon_discount, 2),
            "discount_type": coupon.get("discount_type"),
            "discount_value": coupon.get("discount_value"),
        }

    shipping = body.shipping.model_dump()
    customer_name = _user_name(user, account)
    phone = str(account.get("phone") or "").strip()
    if not re.fullmatch(r"[6-9]\d{9}", phone):
        raise HTTPException(400, "Your account does not have a valid mobile number. Please update it before placing an order.")
    shipping["name"] = customer_name
    shipping["phone"] = phone
    shipping["label"] = str(shipping.get("label") or "Home")
    shipping["state"] = str(shipping.get("state") or "Telangana")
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
        razorpay_order = create_order(total, doc["order_number"])
        if not razorpay_order:
            raise HTTPException(503, "Online payment is currently unavailable")
        doc["razorpay_order_id"] = razorpay_order["id"]

    result = await db.orders.insert_one(doc)
    if coupon_snapshot:
        await db.coupons.update_one({"code": coupon_code}, {"$inc": {"used_count": 1}})
    # The website handles shipment creation manually from its admin workflow.
    if method == "cod":
        _notify_order({**doc, "_id": result.inserted_id}, "pending")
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
    ownership = [{"user_id": user_id}, {"user_id": str(user_id)}, {"email": email}]
    visible_states = [
        {"payment_method": "cod", "status": {"$nin": ["cancelled", "payment_failed"]}},
        {"payment_method": "razorpay", "payment_status": "paid", "status": {"$nin": ["cancelled", "payment_failed"]}},
    ]
    query = {"$and": [{"$or": ownership}, {"$or": visible_states}]}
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
    result = await db.orders.update_one(
        {"_id": order["_id"], "user_id": user_id, "payment_method": "razorpay", "razorpay_order_id": body.razorpay_order_id, "payment_status": "payment_pending", "status": "payment_pending"},
        {
            "$set": {
                "payment_id": body.razorpay_payment_id,
                "razorpay_payment_id": body.razorpay_payment_id,
                "payment_status": "paid",
                "payment_verified_at": now,
                "status": "confirmed",
                "updated_at": now,
            },
            "$push": {"status_history": {"status": "confirmed", "at": now, "source": "razorpay_verify"}},
        },
    )
    if result.modified_count:
        updated = await db.orders.find_one({"_id": order["_id"]})
        if updated:
            _notify_order(updated, "paid")
    return {"verified": True}

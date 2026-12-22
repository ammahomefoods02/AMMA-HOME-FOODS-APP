from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from pathlib import Path
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import FileResponse
from motor.motor_asyncio import AsyncIOMotorClient

from config import settings
from middleware.admin_middleware import get_admin_user
from models import OrderStatusUpdate
from utils.invoice_generator import create_order_pdfs
from utils.shiprocket_service import create_shiprocket_order, assign_shiprocket_awb
from utils.whatsapp_service import send_tracking_whatsapp

router = APIRouter(prefix="/admin", tags=["admin"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

ALLOWED_STATUSES = {
    "pending", "confirmed", "processing", "packed", "ready_to_ship",
    "shipped", "out_for_delivery", "delivered", "cancelled",
    "payment_failed", "returned", "assigned", "picked_up"
}


def oid(value: str):
    if not ObjectId.is_valid(value):
        raise HTTPException(400, "Invalid ID")
    return ObjectId(value)


def jsonable(value):
    if isinstance(value, ObjectId):
        return str(value)

    if isinstance(value, dict):
        return {
            str(key): jsonable(item)
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [jsonable(item) for item in value]

    return value


SAFE_CUSTOMER_FIELDS = {
    "_id",
    "name",
    "full_name",
    "email",
    "phone",
    "role",
    "created_at",
    "createdAt",
    "updated_at",
    "updatedAt",
    "status",
    "is_active",
    "email_verified",
    "phone_verified",
}


def safe_customer(user: dict) -> dict:
    """Return only customer profile fields intended for the admin UI."""
    return jsonable({
        key: value
        for key, value in user.items()
        if key in SAFE_CUSTOMER_FIELDS
    })


def normalize_order(o: dict):
    shipping = o.get("shipping") or {}
    return jsonable({
    **o,
    "_id": str(o.get("_id")),
    "order_number": o.get("order_number") or o.get("order_id") or str(o.get("_id")),
    "customer_name": o.get("customer_name") or o.get("name") or shipping.get("name") or "Customer",
    "name": o.get("name") or o.get("customer_name") or shipping.get("name") or "Customer",
    "email": o.get("email") or "",
    "phone": o.get("phone") or shipping.get("phone") or "",
    "total_amount": float(o.get("total_amount") or o.get("total") or 0),
    "payment_method": o.get("payment_method") or o.get("payment") or "cod",
    "payment_status": o.get("payment_status") or "pending",
    "status": o.get("status") or "pending",
    "created_at": o.get("created_at") or o.get("createdAt") or o.get("date"),
    "shipping": shipping,
    "items": o.get("items") or [],
})

@router.get("/stats")
async def stats(admin: dict = Depends(get_admin_user)):
    """Website-compatible Admin dashboard metrics from the shared MongoDB."""
    total_orders = await db.orders.count_documents({})
    total_users = await db.users.count_documents({"role": "customer"})
    if total_users == 0:
        total_users = await db.users.count_documents({})
    total_products = await db.products.count_documents({})
    revenue_rows = await db.orders.aggregate([{"$match": {"$or": [{"payment_status": {"$in": ["paid", "Paid"]}}, {"payment_method": "cod", "status": "delivered"}]}}, {"$group": {"_id": None, "total": {"$sum": {"$convert": {"input": {"$ifNull": ["$total", "$total_amount"]}, "to": "double", "onError": 0, "onNull": 0}}}}}]).to_list(length=1)
    total_revenue = float(revenue_rows[0]["total"]) if revenue_rows else 0.0
    cod_rows = await db.orders.aggregate([{"$match": {"payment_method": "cod", "payment_status": {"$ne": "paid"}}}, {"$group": {"_id": None, "total": {"$sum": {"$convert": {"input": {"$ifNull": ["$total", "$total_amount"]}, "to": "double", "onError": 0, "onNull": 0}}}}}]).to_list(length=1)
    pending_cod = float(cod_rows[0]["total"]) if cod_rows else 0.0
    india_tz = ZoneInfo("Asia/Kolkata")
    today = datetime.now(india_tz).date()
    today_count = 0
    async for o in db.orders.find({}, {"created_at": 1, "createdAt": 1, "date": 1}):
        value = o.get("created_at") or o.get("createdAt") or o.get("date")
        order_day = None
        if isinstance(value, datetime):
            # PyMongo's naive datetime values represent UTC.
            if value.tzinfo is None:
                value = value.replace(tzinfo=timezone.utc)
            order_day = value.astimezone(india_tz).date()
        elif value:
            raw_value = str(value).strip()
            try:
                parsed = datetime.fromisoformat(raw_value.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=timezone.utc)
                order_day = parsed.astimezone(india_tz).date()
            except (TypeError, ValueError):
                # Legacy date-only strings may already represent the India date.
                if raw_value[:10] == today.isoformat():
                    order_day = today
        if order_day == today:
            today_count += 1
    status_counts = {}
    async for row in db.orders.aggregate([{"$group": {"_id": "$status", "count": {"$sum": 1}}}]): status_counts[str(row.get("_id") or "unknown")] = int(row["count"])
    return {"total_orders": total_orders, "today_orders": today_count, "orders_today": today_count, "total_users": total_users, "total_products": total_products, "total_revenue": total_revenue, "pending_cod": pending_cod, "paid_orders": await db.orders.count_documents({"payment_status": {"$in": ["paid", "Paid"]}}), "failed_payments": await db.orders.count_documents({"payment_status": {"$in": ["failed", "Failed"]}}), **status_counts, "status_counts": status_counts, "database": "connected"}

@router.get("/orders")
async def all_orders(admin: dict = Depends(get_admin_user)):
    items = []
    async for o in db.orders.find().sort([("created_at", -1), ("createdAt", -1), ("date", -1)]):
        items.append(normalize_order(o))
    return items


@router.get("/orders/{order_id}")
async def get_admin_order(order_id: str, admin: dict = Depends(get_admin_user)):
    o = await db.orders.find_one({"_id": oid(order_id)})
    if not o:
        raise HTTPException(404, "Order not found")
    return normalize_order(o)


@router.put("/orders/{order_id}/status")
async def update_status(order_id: str, body: OrderStatusUpdate, admin: dict = Depends(get_admin_user)):
    status = str(body.status).lower()
    if status not in ALLOWED_STATUSES:
        raise HTTPException(400, "Unsupported order status")
    result = await db.orders.update_one({"_id": oid(order_id)}, {"$set": {"status": status, "updated_at": datetime.now(timezone.utc)}})
    if result.matched_count == 0:
        raise HTTPException(404, "Order not found")
    order = await db.orders.find_one({"_id": oid(order_id)})
    if order and order.get("awb_code"):
        try:
            send_tracking_whatsapp(order, status)
        except Exception as exc:
            print("Tracking WhatsApp error:", exc)
    return {"ok": True, "status": status}


@router.get("/orders/{order_id}/invoice")
async def invoice(order_id: str, admin: dict = Depends(get_admin_user)):
    order = await db.orders.find_one({"_id": oid(order_id)})
    if not order:
        raise HTTPException(404, "Order not found")
    pdfs = order.get("invoices")
    if not pdfs:
        pdfs = create_order_pdfs(order)
        await db.orders.update_one({"_id": order["_id"]}, {"$set": {"invoices": pdfs, "invoice": pdfs.get("invoice")}})
    filename = pdfs.get("invoice") or pdfs.get("summary")
    path = Path(__file__).resolve().parents[1] / "invoices" / filename
    if not path.exists():
        raise HTTPException(404, "Invoice PDF not found")
    return FileResponse(path, media_type="application/pdf", filename=filename)


@router.post("/orders/{order_id}/shiprocket")
async def create_or_refresh_shiprocket(order_id: str, admin: dict = Depends(get_admin_user)):
    order = await db.orders.find_one({"_id": oid(order_id)})
    if not order:
        raise HTTPException(404, "Order not found")
    try:
        response = create_shiprocket_order(order)
        if not response:
            raise HTTPException(502, "Shiprocket did not return a shipment")
        shipment_id = response.get("shipment_id") or response.get("shipmentId")
        awb = response.get("awb_code") or response.get("awb") or ""
        courier = response.get("courier_name") or response.get("courier") or ""
        if shipment_id and not awb:
            awb_response = assign_shiprocket_awb(shipment_id)
            data = awb_response.get("response") if isinstance(awb_response, dict) and isinstance(awb_response.get("response"), dict) else (awb_response or {})
            awb = data.get("awb_code") or data.get("awb") or awb
            courier = data.get("courier_name") or data.get("courier") or courier
        update = {"shiprocket_response": response, "delivery_provider": "shiprocket"}
        if shipment_id: update["shipment_id"] = shipment_id
        if awb: update["awb_code"] = str(awb)
        if courier: update["courier_name"] = courier
        await db.orders.update_one({"_id": order["_id"]}, {"$set": update})
        latest = await db.orders.find_one({"_id": order["_id"]})
        return {"success": True, **normalize_order(latest), "shiprocket": response}
    except HTTPException:
        raise
    except Exception as exc:
        print("Shiprocket admin error:", exc)
        raise HTTPException(502, "Shiprocket operation failed")


@router.post("/orders/{order_id}/cod-collected")
async def cod_collected(order_id: str, admin: dict = Depends(get_admin_user)):
    result = await db.orders.update_one({"_id": oid(order_id)}, {"$set": {"payment_status": "paid", "cod_collected": True, "cod_collected_at": datetime.now(timezone.utc)}})
    if result.matched_count == 0:
        raise HTTPException(404, "Order not found")
    return {"ok": True}


@router.get("/contacts")
async def all_contacts(admin: dict = Depends(get_admin_user)):
    return [jsonable(c) async for c in db.contacts.find().sort("created_at", -1)]


@router.get("/customers")
async def customers(admin: dict = Depends(get_admin_user)):
    result = []
    async for u in db.users.find().sort("created_at", -1):
        uid = str(u.get("_id"))
        orders_count = await db.orders.count_documents({"$or": [{"user_id": uid}, {"email": str(u.get("email") or "").lower()}]})
        addresses_count = await db.addresses.count_documents({"$or": [{"user_id": uid}, {"email": str(u.get("email") or "").lower()}]})
        result.append({**safe_customer(u), "orders_count": orders_count, "addresses_count": addresses_count})
    return result


@router.get("/customers/{customer_id}")
async def customer_detail(customer_id: str, admin: dict = Depends(get_admin_user)):
    if not ObjectId.is_valid(customer_id): raise HTTPException(400, "Invalid customer ID")
    user = await db.users.find_one({"_id": ObjectId(customer_id)})
    if not user: raise HTTPException(404, "Customer not found")
    email = str(user.get("email") or "").strip().lower(); uid = str(user.get("_id"))
    orders = [normalize_order(o) async for o in db.orders.find({"$or": [{"user_id": uid}, {"user_id": user.get("_id")}, {"email": email}]}).sort("created_at", -1)]
    customer = safe_customer(user)
    customer["orders"] = orders
    customer["order_count"] = len(orders)
    customer["total_spent"] = sum(
        float(o.get("total_amount") or o.get("total") or 0)
        for o in orders
        if str(o.get("payment_status")).lower() == "paid"
    )
    return customer


@router.get("/products")
async def all_products(admin: dict = Depends(get_admin_user)):
    return [jsonable(p) async for p in db.products.find().sort("name", 1)]


@router.get("/email-logs")
async def email_logs(admin: dict = Depends(get_admin_user)):
    return [jsonable(x) async for x in db.email_logs.find().sort("created_at", -1).limit(200)]


@router.get("/delivery-settings")
async def get_delivery_settings(admin: dict = Depends(get_admin_user)):
    data = await db.settings.find_one({"key": "delivery"})
    return {"enabled": bool(data.get("enabled")) if data else False, "charge": float(data.get("charge", 0)) if data else 0}


@router.put("/delivery-settings")
async def set_delivery_settings(payload: dict = Body(...), admin: dict = Depends(get_admin_user)):
    enabled = bool(payload.get("enabled"))
    charge = float(payload.get("charge") or 0)
    await db.settings.update_one({"key": "delivery"}, {"$set": {"key": "delivery", "enabled": enabled, "charge": charge, "updated_at": datetime.now(timezone.utc)}}, upsert=True)
    return {"enabled": enabled, "charge": charge}


@router.get("/collection/{collection}")
async def collection(collection: str, admin: dict = Depends(get_admin_user)):
    # Authentication records and user documents must never be exposed by
    # the generic collection browser. Customer profiles have dedicated,
    # explicitly sanitized endpoints above.
    allowed = {"addresses", "messages", "campaigns", "email_logs"}
    if collection not in allowed:
        raise HTTPException(400, "Collection not available")
    return [jsonable(x) async for x in db[collection].find().sort([("created_at", -1), ("createdAt", -1)]).limit(500)]


@router.get("/collections/{collection}")
async def collections_alias(collection: str, admin: dict = Depends(get_admin_user)):
    """Compatibility alias for older App Admin builds."""
    return await collection(collection, admin)


@router.get("/system")
async def system_status(admin: dict = Depends(get_admin_user)):
    try:
        await db.command("ping")
        connected = True
    except Exception:
        connected = False
    return {"database": "MongoDB Connected" if connected else "MongoDB Error", "orders": await db.orders.count_documents({}), "products": await db.products.count_documents({}), "users": await db.users.count_documents({})}

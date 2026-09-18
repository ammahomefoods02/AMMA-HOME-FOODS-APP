from datetime import datetime, timezone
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


def jsonable(doc: dict):
    if not doc:
        return doc
    if "_id" in doc:
        doc["_id"] = str(doc["_id"])
    return doc


def normalize_order(o: dict):
    shipping = o.get("shipping") or {}
    return {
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
    }


@router.get("/stats")
async def stats(admin: dict = Depends(get_admin_user)):
    orders = await db.orders.count_documents({})
    users = await db.users.count_documents({})
    products = await db.products.count_documents({})
    paid_pipeline = [
        {"$match": {"$or": [{"payment_status": "paid"}, {"payment_status": "Paid"}]}},
        {"$group": {"_id": None, "total": {"$sum": {"$convert": {"input": {"$ifNull": ["$total_amount", "$total"]}, "to": "double", "onError": 0, "onNull": 0}}}}}
    ]
    revenue_doc = await db.orders.aggregate(paid_pipeline).to_list(length=1)
    revenue = float(revenue_doc[0]["total"]) if revenue_doc else 0
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_count = 0
    async for o in db.orders.find({}):
        dt = o.get("created_at") or o.get("createdAt") or o.get("date")
        if dt and str(dt).startswith(today):
            today_count += 1
    status_counts = {}
    async for row in db.orders.aggregate([{"$group": {"_id": "$status", "count": {"$sum": 1}}}]):
        status_counts[str(row.get("_id") or "unknown")] = row["count"]
    return {
        "total_orders": orders,
        "total_users": users,
        "total_products": products,
        "total_revenue": revenue,
        "orders_today": today_count,
        "status_counts": status_counts,
        "database": "connected",
    }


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
        result.append({**jsonable(u), "orders_count": orders_count, "addresses_count": addresses_count})
    return result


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
    allowed = {"addresses", "admins", "messages", "password_otps", "sessions", "signup_otps", "users", "campaigns", "email_logs"}
    if collection not in allowed:
        raise HTTPException(400, "Collection not available")
    return [jsonable(x) async for x in db[collection].find().sort([("created_at", -1), ("createdAt", -1)]).limit(500)]


@router.get("/system")
async def system_status(admin: dict = Depends(get_admin_user)):
    try:
        await db.command("ping")
        connected = True
    except Exception:
        connected = False
    return {"database": "MongoDB Connected" if connected else "MongoDB Error", "orders": await db.orders.count_documents({}), "products": await db.products.count_documents({}), "users": await db.users.count_documents({})}

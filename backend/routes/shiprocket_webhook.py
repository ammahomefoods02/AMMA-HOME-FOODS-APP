from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
from config import settings
from middleware.auth_middleware import get_current_user
from utils.notification_service import tracking_notifications
from utils.email_service import send_status_email

router = APIRouter(prefix="/shiprocket", tags=["shiprocket"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def utc_now(): return datetime.now(timezone.utc)


def normalize_delivery_status(value: str) -> str:
    text = str(value or "").strip().lower()
    if "delivered" in text: return "delivered"
    if "out for delivery" in text or "out-for-delivery" in text: return "out_for_delivery"
    if "in transit" in text or "transit" in text or "shipped" in text: return "shipped"
    if "pickup" in text or "picked" in text: return "shipped"
    if "awb" in text or "ready to ship" in text or text == "new": return "confirmed"
    return "confirmed"


def extract_tracking_data(payload: dict) -> dict:
    tracking = payload.get("tracking_data") if isinstance(payload.get("tracking_data"), dict) else payload
    activities = tracking.get("shipment_track_activities") or []
    latest = activities[0] if activities and isinstance(activities[0], dict) else {}
    current_status = tracking.get("shipment_status") or tracking.get("current_status") or tracking.get("status") or latest.get("activity") or ""
    return {
        "tracking_data": tracking,
        "activities": activities,
        "shipment_track": tracking.get("shipment_track") or [],
        "current_status": current_status,
        "current_location": latest.get("location") or tracking.get("current_location") or tracking.get("location") or "",
        "estimated_delivery": tracking.get("etd") or tracking.get("edd") or tracking.get("estimated_delivery_date") or "",
        "courier_name": tracking.get("courier_name") or tracking.get("courier") or "",
    }


@router.get("/webhook")
async def webhook_health():
    return {"ok": True, "service": "shiprocket-webhook"}


@router.post("/webhook")
async def shiprocket_webhook(request: Request):
    supplied = request.headers.get("x-api-key") or request.headers.get("authorization")
    if not settings.SHIPROCKET_WEBHOOK_TOKEN or supplied != settings.SHIPROCKET_WEBHOOK_TOKEN:
        raise HTTPException(401, "Invalid webhook token")
    data = await request.json()
    awb = str(data.get("awb") or data.get("awb_code") or data.get("awb_code_number") or "").strip()
    if not awb: return {"success": True, "ignored": True}
    order = await db.orders.find_one({"awb_code": awb})
    if not order: return {"success": True, "ignored": True}
    parsed = extract_tracking_data(data)
    raw_status = parsed["current_status"]
    normalized = normalize_delivery_status(raw_status)
    fields = {
        "status": normalized,
        "shipment_status": raw_status,
        "current_location": parsed["current_location"],
        "estimated_delivery": parsed["estimated_delivery"],
        "last_tracking_update": utc_now(),
        "shiprocket_webhook_last": data,
    }
    if parsed["courier_name"]: fields["courier_name"] = parsed["courier_name"]
    history = {"status": raw_status or normalized, "normalized_status": normalized, "location": parsed["current_location"], "date": datetime.now(timezone.utc).isoformat(), "timestamp": utc_now()}
    await db.orders.update_one({"_id": order["_id"]}, {"$set": fields, "$push": {"tracking_history": history}})
    updated = await db.orders.find_one({"_id": order["_id"]})
    if normalized in {"shipped", "out_for_delivery", "delivered"}:
        tracking_notifications(updated, normalized)
        if updated.get("email"):
            send_status_email(updated["email"], updated.get("name") or updated.get("shipping", {}).get("name") or "Customer", updated.get("order_number") or updated.get("order_id"), normalized)
    return {"success": True}


@router.get("/track/{awb_code}")
async def track_awb(awb_code: str, user: dict = Depends(get_current_user)):
    from utils.shiprocket_service import track_shiprocket_awb
    awb_code = str(awb_code or "").strip()
    user_id = str(user.get("sub") or "")
    if not ObjectId.is_valid(user_id):
        raise HTTPException(401, "Invalid account identity")
    order = await db.orders.find_one({
        "awb_code": awb_code,
        "$or": [{"user_id": ObjectId(user_id)}, {"user_id": user_id}],
    })
    if not order: raise HTTPException(404, "AWB not found for this account")
    result = track_shiprocket_awb(awb_code)
    if not result.get("success"): raise HTTPException(502, "Unable to load live shipment tracking")
    parsed = extract_tracking_data(result.get("data") or {})
    normalized = normalize_delivery_status(parsed["current_status"])
    await db.orders.update_one({"_id": order["_id"]}, {"$set": {
        "status": normalized, "shipment_status": parsed["current_status"], "current_location": parsed["current_location"],
        "estimated_delivery": parsed["estimated_delivery"], "last_tracking_update": utc_now(), "shiprocket_tracking_last": result.get("data") or {},
        "courier_name": parsed["courier_name"] or order.get("courier_name", ""),
    }})
    return {
        "success": True, "order_number": order.get("order_number") or order.get("order_id"), "awb_code": awb_code,
        "courier_name": parsed["courier_name"] or order.get("courier_name", ""), "status": normalized,
        "current_status": parsed["current_status"], "current_location": parsed["current_location"],
        "estimated_delivery": parsed["estimated_delivery"], "last_update": utc_now(),
        "activities": parsed["activities"], "shipment_track": parsed["shipment_track"],
    }

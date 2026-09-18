import hmac
import hashlib
from fastapi import APIRouter, HTTPException, Request
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from config import settings
from utils.razorpay_handler import verify_webhook_signature
from utils.invoice_generator import create_order_pdfs
from utils.notification_service import order_notifications

router = APIRouter(prefix="/razorpay", tags=["razorpay"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


@router.get("/webhook")
async def webhook_health():
    return {"ok": True, "service": "razorpay-webhook"}


@router.post("/webhook")
async def razorpay_webhook(request: Request):
    raw = await request.body()
    signature = request.headers.get("x-razorpay-signature", "")
    if not verify_webhook_signature(raw, signature):
        raise HTTPException(401, "Invalid Razorpay webhook signature")
    data = await request.json()
    event = str(data.get("event", ""))
    payload = data.get("payload") or {}
    payment = (payload.get("payment") or {}).get("entity") or {}
    order_id = payment.get("order_id")
    payment_id = payment.get("id")
    if not order_id:
        order_entity = (payload.get("order") or {}).get("entity") or {}
        order_id = order_entity.get("id")
    if not order_id:
        return {"ok": True, "ignored": True}
    order = await db.orders.find_one({"razorpay_order_id": order_id})
    if not order:
        return {"ok": True, "ignored": True}
    if event in {"payment.captured", "order.paid"}:
        update = {"payment_status": "paid", "status": "confirmed"}
        if payment_id: update["razorpay_payment_id"] = payment_id
        await db.orders.update_one({"_id": order["_id"]}, {"$set": update})
        order = await db.orders.find_one({"_id": order["_id"]})
        if not order.get("invoices"):
            pdfs = create_order_pdfs(order)
            await db.orders.update_one({"_id": order["_id"]}, {"$set": {"invoices": pdfs, "invoice": pdfs.get("invoice")}})
            order["invoices"] = pdfs
        if not order.get("webhook_notifications_sent"):
            result = order_notifications(order, order.get("invoices"))
            await db.orders.update_one({"_id": order["_id"]}, {"$set": {"webhook_notifications_sent": True, "webhook_notification_result": result}})
    elif event in {"payment.failed"}:
        await db.orders.update_one({"_id": order["_id"]}, {"$set": {"payment_status": "failed"}})
    return {"ok": True}

from fastapi import APIRouter, Request
from motor.motor_asyncio import AsyncIOMotorClient
from config import settings

router = APIRouter(prefix="/shiprocket", tags=["shiprocket"])

db = AsyncIOMotorClient(
    settings.MONGODB_URL
)[settings.DATABASE_NAME]


@router.post("/webhook")
async def shiprocket_webhook(request: Request):

    token = request.headers.get("x-api-key")

    if token != settings.SHIPROCKET_WEBHOOK_TOKEN:
        return {"success": False}

    data = await request.json()

    awb = data.get("awb") or data.get("awb_code")

    status = (
        data.get("current_status")
        or data.get("status")
        or ""
    )

    order = await db.orders.find_one({
        "awb_code": awb
    })

    if not order:
        return {"success": True}

    new_status = order["status"]

    s = status.lower()

    if "shipped" in s:
        new_status = "shipped"

    if "out for delivery" in s:
        new_status = "out_for_delivery"

    if "delivered" in s:
        new_status = "delivered"

    await db.orders.update_one(
        {"_id": order["_id"]},
        {
            "$set": {
                "status": new_status
            }
        }
    )

    return {"success": True}
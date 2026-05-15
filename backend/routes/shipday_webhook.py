from fastapi import APIRouter, Request
from database import orders_collection

router = APIRouter()

@router.post("/shipday-webhook")
async def shipday_webhook(request: Request):

    data = await request.json()

    print("SHIPDAY WEBHOOK:", data)

    order_number = data.get("orderNumber")
    status = data.get("status")

    if order_number and status:

        await orders_collection.update_one(
            {"order_number": order_number},
            {
                "$set": {
                    "delivery_status": status,
                    "shipday_data": data
                }
            }
        )

        print(f"UPDATED ORDER {order_number} -> {status}")

    return {
        "success": True
    }
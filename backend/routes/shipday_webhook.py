from fastapi import APIRouter, Request

router = APIRouter()

@router.post("/shipday-webhook")
async def shipday_webhook(request: Request):
    data = await request.json()

    print("SHIPDAY WEBHOOK:", data)

    return {
        "success": True
    }
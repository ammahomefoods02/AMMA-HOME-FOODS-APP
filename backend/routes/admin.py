from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId

from models import OrderStatusUpdate
from config import settings
from middleware.admin_middleware import get_admin_user

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(get_admin_user)])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

@router.get("/orders")
async def all_orders():
    items = []
    async for o in db.orders.find().sort("created_at", -1):
        o["_id"] = str(o["_id"]); items.append(o)
    return items

@router.put("/orders/{order_id}/status")
async def update_status(order_id: str, body: OrderStatusUpdate):
    await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": {"status": body.status}})
    return {"ok": True}

@router.get("/contacts")
async def all_contacts():
    items = []
    async for c in db.contacts.find().sort("created_at", -1):
        c["_id"] = str(c["_id"]); items.append(c)
    return items

@router.get("/products")
async def all_products():
    items = []

    async for product in db.products.find().sort("name", 1):
        product["_id"] = str(product["_id"])
        items.append(product)

    return items

@router.get("/stats")
async def stats():
    return {
        "total_orders": await db.orders.count_documents({}),
        "total_users": await db.users.count_documents({}),
        "total_products": await db.products.count_documents({}),
        "total_revenue": sum([o["total_amount"] async for o in db.orders.find({"payment_status": "paid"})]),
    }

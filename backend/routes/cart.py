from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorClient
from models import CartItem
from middleware.auth_middleware import get_current_user
from config import settings

router = APIRouter(prefix="/cart", tags=["cart"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

@router.get("")
async def get_cart(user: dict = Depends(get_current_user)):
    items = []
    async for it in db.cart.find({"user_id": user["sub"]}):
        it["_id"] = str(it["_id"]); items.append(it)
    return items

@router.post("")
async def add_to_cart(item: CartItem, user: dict = Depends(get_current_user)):
    await db.cart.update_one(
        {"user_id": user["sub"], "product_id": item.product_id, "weight": item.weight},
        {"$set": {**item.model_dump(), "user_id": user["sub"]}, "$inc": {}},
        upsert=True,
    )
    return {"ok": True}

@router.put("/{item_id}")
async def update_qty(item_id: str, body: dict, user: dict = Depends(get_current_user)):
    from bson import ObjectId
    await db.cart.update_one({"_id": ObjectId(item_id), "user_id": user["sub"]}, {"$set": {"quantity": body["quantity"]}})
    return {"ok": True}

@router.delete("/{item_id}")
async def remove(item_id: str, user: dict = Depends(get_current_user)):
    from bson import ObjectId
    await db.cart.delete_one({"_id": ObjectId(item_id), "user_id": user["sub"]})
    return {"ok": True}

@router.delete("")
async def clear(user: dict = Depends(get_current_user)):
    await db.cart.delete_many({"user_id": user["sub"]})
    return {"ok": True}

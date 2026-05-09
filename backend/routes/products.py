from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from models import Product
from middleware.auth_middleware import require_admin
from config import settings

router = APIRouter(prefix="/products", tags=["products"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

@router.get("")
async def list_products(category: str | None = None):
    q = {"is_active": True}
    if category: q["category"] = category
    items = []
    async for p in db.products.find(q):
        p["_id"] = str(p["_id"]); items.append(p)
    return items

@router.get("/{product_id}")
async def get_product(product_id: str):
    p = await db.products.find_one({"id": product_id})
    if not p: raise HTTPException(404)
    p["_id"] = str(p["_id"]); return p

@router.post("", dependencies=[Depends(require_admin)])
async def create_product(body: Product):
    await db.products.insert_one(body.model_dump())
    return {"ok": True}

@router.put("/{product_id}", dependencies=[Depends(require_admin)])
async def update_product(product_id: str, body: dict):
    await db.products.update_one({"id": product_id}, {"$set": body})
    return {"ok": True}

@router.delete("/{product_id}", dependencies=[Depends(require_admin)])
async def delete_product(product_id: str):
    await db.products.delete_one({"id": product_id})
    return {"ok": True}

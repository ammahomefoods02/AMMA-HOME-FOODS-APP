from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from bson import ObjectId
from config import settings
from motor.motor_asyncio import AsyncIOMotorClient
from middleware.auth_middleware import get_current_user

router = APIRouter(prefix="/addresses", tags=["addresses"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

class AddressBody(BaseModel):
    user_id: str
    name: str
    phone: str
    house: str
    street: str
    city: str
    state: str
    pincode: str
    landmark: str = ""
    lat: float | None = None
    lng: float | None = None
    is_default: bool = False

async def _identity(user_id: str):
    user = await db.users.find_one({"_id": ObjectId(user_id)}) if ObjectId.is_valid(user_id) else None
    if not user:
        user = await db.users.find_one({"id": user_id})
    return user

@router.post("/")
async def add_address(body: AddressBody, user: dict = Depends(get_current_user)):
    if str(user.get("sub")) != str(body.user_id):
        raise HTTPException(403, "Address does not belong to this account")
    email = str(user.get("email") or "").strip().lower()
    doc = body.model_dump()
    doc["user_id"] = str(user["sub"])
    doc["email"] = email
    if doc.get("is_default"):
        await db.addresses.update_many({"$or": [{"user_id": doc["user_id"]}, {"email": email}]}, {"$set": {"is_default": False}})
    res = await db.addresses.insert_one(doc)
    doc["_id"] = str(res.inserted_id)
    return {"message": "Address saved", "address": doc}

@router.get("/{user_id}")
async def get_addresses(user_id: str, user: dict = Depends(get_current_user)):
    if str(user.get("sub")) != str(user_id):
        raise HTTPException(403, "Address access denied")
    email = str(user.get("email") or "").strip().lower()
    query = {"$or": [{"user_id": str(user_id)}, {"email": email}]}
    addresses = []
    async for a in db.addresses.find(query).sort("is_default", -1):
        a["_id"] = str(a["_id"])
        addresses.append(a)
    return {"addresses": addresses}

@router.put("/{address_id}")
async def update_address(address_id: str, body: AddressBody, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(address_id) or str(user.get("sub")) != str(body.user_id):
        raise HTTPException(400, "Invalid address")
    existing = await db.addresses.find_one({"_id": ObjectId(address_id)})
    if not existing or (existing.get("user_id") != str(user["sub"]) and existing.get("email") != str(user.get("email") or "").lower()):
        raise HTTPException(404, "Address not found")
    doc = body.model_dump()
    doc["user_id"] = str(user["sub"])
    doc["email"] = str(user.get("email") or "").strip().lower()
    if doc.get("is_default"):
        await db.addresses.update_many({"$or": [{"user_id": doc["user_id"]}, {"email": doc["email"]}]}, {"$set": {"is_default": False}})
    await db.addresses.update_one({"_id": ObjectId(address_id)}, {"$set": doc})
    return {"message": "Address updated"}

@router.delete("/{address_id}")
async def delete_address(address_id: str, user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(address_id):
        raise HTTPException(400, "Invalid address")
    existing = await db.addresses.find_one({"_id": ObjectId(address_id)})
    if not existing or (existing.get("user_id") != str(user["sub"]) and existing.get("email") != str(user.get("email") or "").lower()):
        raise HTTPException(404, "Address not found")
    await db.addresses.delete_one({"_id": ObjectId(address_id)})
    return {"message": "Address deleted"}

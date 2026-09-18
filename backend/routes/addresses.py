from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from middleware.auth_middleware import get_current_user
from config import settings

router = APIRouter(prefix="/addresses", tags=["addresses"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

class AddressBody(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    house: str = Field(min_length=1, max_length=150)
    street: str = Field(min_length=1, max_length=150)
    city: str = Field(min_length=2, max_length=80)
    state: str = "Telangana"
    pincode: str = Field(pattern=r"^\d{6}$")
    landmark: str = ""
    lat: float | None = None
    lng: float | None = None
    is_default: bool = False


def _id(value: str):
    if not ObjectId.is_valid(value): raise HTTPException(400, "Invalid address ID")
    return ObjectId(value)

@router.post("")
async def add_address(body: AddressBody, user: dict = Depends(get_current_user)):
    user_id = str(user["sub"]); doc = body.model_dump(); doc["user_id"] = user_id
    if doc["is_default"]: await db.addresses.update_many({"user_id": user_id}, {"$set": {"is_default": False}})
    result = await db.addresses.insert_one(doc); doc["_id"] = str(result.inserted_id)
    return {"message": "Address saved", "address": doc}

@router.get("")
async def get_addresses(user: dict = Depends(get_current_user)):
    addresses = []
    async for a in db.addresses.find({"user_id": str(user["sub"])}).sort("is_default", -1):
        a["_id"] = str(a["_id"]); addresses.append(a)
    return {"addresses": addresses}

@router.put("/{address_id}")
async def update_address(address_id: str, body: AddressBody, user: dict = Depends(get_current_user)):
    oid = _id(address_id); user_id = str(user["sub"]); doc = body.model_dump()
    if doc["is_default"]: await db.addresses.update_many({"user_id": user_id}, {"$set": {"is_default": False}})
    result = await db.addresses.update_one({"_id": oid, "user_id": user_id}, {"$set": doc})
    if result.matched_count == 0: raise HTTPException(404, "Address not found")
    return {"message": "Address updated"}

@router.delete("/{address_id}")
async def delete_address(address_id: str, user: dict = Depends(get_current_user)):
    result = await db.addresses.delete_one({"_id": _id(address_id), "user_id": str(user["sub"])})
    if result.deleted_count == 0: raise HTTPException(404, "Address not found")
    return {"message": "Address deleted"}

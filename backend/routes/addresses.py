from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from bson import ObjectId
from config import settings
from motor.motor_asyncio import AsyncIOMotorClient

router = APIRouter(prefix="/addresses", tags=["addresses"])

client = AsyncIOMotorClient(settings.MONGODB_URL)
db = client[settings.DATABASE_NAME]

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

@router.post("/")
async def add_address(body: AddressBody):
    doc = body.dict()
    res = await db.addresses.insert_one(doc)
    doc["_id"] = str(res.inserted_id)
    return {"message": "Address saved", "address": doc}

@router.get("/{user_id}")
async def get_addresses(user_id: str):
    addresses = []
    async for a in db.addresses.find({"user_id": user_id}):
        a["_id"] = str(a["_id"])
        addresses.append(a)
    return {"addresses": addresses}

@router.put("/{address_id}")
async def update_address(address_id: str, body: AddressBody):
    await db.addresses.update_one(
        {"_id": ObjectId(address_id)},
        {"$set": body.dict()}
    )
    return {"message": "Address updated"}

@router.delete("/{address_id}")
async def delete_address(address_id: str):
    await db.addresses.delete_one({"_id": ObjectId(address_id)})
    return {"message": "Address deleted"}
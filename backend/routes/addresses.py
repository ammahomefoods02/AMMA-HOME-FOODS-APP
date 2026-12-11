from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from bson import ObjectId
from config import settings
from motor.motor_asyncio import AsyncIOMotorClient
from middleware.auth_middleware import get_current_user

router = APIRouter(prefix="/addresses", tags=["addresses"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


class AddressBody(BaseModel):
    user_id: str | None = None
    name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=10, max_length=15)
    house: str = ""
    street: str = ""
    address: str | None = None
    city: str
    state: str = "Telangana"
    pincode: str = Field(pattern=r"^\d{6}$")
    landmark: str = ""
    lat: float | None = None
    lng: float | None = None
    label: str = "Home"
    is_default: bool = False


def _oid(user: dict) -> ObjectId:
    value = str(user.get("sub") or "")
    if not ObjectId.is_valid(value):
        raise HTTPException(401, "Invalid account identity")
    return ObjectId(value)


def _address_text(body: AddressBody) -> str:
    if body.address and body.address.strip():
        return body.address.strip()
    return ", ".join(part.strip() for part in (body.house, body.street, body.landmark) if part and part.strip())


def _serialize(address: dict) -> dict:
    doc = dict(address)
    doc["_id"] = str(doc["_id"])
    doc["user_id"] = str(doc.get("user_id", ""))
    doc["house"] = doc.get("house", "")
    doc["street"] = doc.get("street", doc.get("address", ""))
    doc["address"] = doc.get("address", "")
    doc["is_default"] = bool(doc.get("is_default", False))
    return doc


@router.post("/")
async def add_address(body: AddressBody, user: dict = Depends(get_current_user)):
    user_oid = _oid(user)
    if body.user_id and str(user_oid) != body.user_id:
        raise HTTPException(403, "Address does not belong to this account")
    email = str(user.get("email") or "").strip().lower()
    doc = {
        "user_id": user_oid,
        "label": body.label,
        "name": body.name.strip(),
        "phone": body.phone,
        "address": _address_text(body),
        "city": body.city.strip(),
        "state": body.state.strip(),
        "pincode": body.pincode,
        "created_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc),
    }
    if body.is_default:
        await db.addresses.update_many({"$or": [{"user_id": user_oid}, {"user_id": str(user_oid)}]}, {"$set": {"is_default": False}})
        doc["is_default"] = True
    result = await db.addresses.insert_one(doc)
    doc["_id"] = result.inserted_id
    return {"message": "Address saved", "address": _serialize(doc)}


@router.get("/{user_id}")
async def get_addresses(user_id: str, user: dict = Depends(get_current_user)):
    user_oid = _oid(user)
    if str(user_oid) != user_id:
        raise HTTPException(403, "Address access denied")
    addresses = []
    async for address in db.addresses.find({"$or": [{"user_id": user_oid}, {"user_id": str(user_oid)}]}).sort("is_default", -1):
        addresses.append(_serialize(address))
    return {"addresses": addresses}


@router.put("/{address_id}")
async def update_address(address_id: str, body: AddressBody, user: dict = Depends(get_current_user)):
    user_oid = _oid(user)
    if not ObjectId.is_valid(address_id):
        raise HTTPException(400, "Invalid address")
    if body.user_id and str(user_oid) != body.user_id:
        raise HTTPException(403, "Address does not belong to this account")
    query = {"_id": ObjectId(address_id), "$or": [{"user_id": user_oid}, {"user_id": str(user_oid)}]}
    existing = await db.addresses.find_one(query)
    if not existing:
        raise HTTPException(404, "Address not found")
    doc = {
        "label": body.label,
        "name": body.name.strip(),
        "phone": body.phone,
        "address": _address_text(body),
        "city": body.city.strip(),
        "state": body.state.strip(),
        "pincode": body.pincode,
    }
    if body.is_default:
        await db.addresses.update_many({"user_id": user_oid}, {"$set": {"is_default": False}})
        doc["is_default"] = True
    await db.addresses.update_one(query, {"$set": doc})
    return {"message": "Address updated"}


@router.delete("/{address_id}")
async def delete_address(address_id: str, user: dict = Depends(get_current_user)):
    user_oid = _oid(user)
    if not ObjectId.is_valid(address_id):
        raise HTTPException(400, "Invalid address")
    result = await db.addresses.delete_one({"_id": ObjectId(address_id), "$or": [{"user_id": user_oid}, {"user_id": str(user_oid)}]})
    if not result.deleted_count:
        raise HTTPException(404, "Address not found")
    return {"message": "Address deleted"}

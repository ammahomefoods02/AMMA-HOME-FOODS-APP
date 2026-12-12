from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel

from config import settings
from middleware.auth_middleware import get_current_user

router = APIRouter(prefix="/addresses", tags=["addresses"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


class AddressBody(BaseModel):
    # user_id is accepted for compatibility, but ownership always comes from JWT.
    user_id: str | None = None
    label: str = "Home"
    name: str
    phone: str = ""
    # Website format
    address: str | None = None
    # Android checkout format
    house: str = ""
    street: str = ""
    city: str
    state: str = "Telangana"
    pincode: str
    landmark: str = ""
    lat: float | None = None
    lng: float | None = None
    is_default: bool = False


def _owner_query(user: dict) -> dict:
    """Match current website ObjectId records and legacy Android string records."""
    user_id = str(user.get("sub") or "")
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=401, detail="Invalid account identity")

    clauses = [
        {"user_id": ObjectId(user_id)},
        {"user_id": user_id},
    ]

    # Some older records may have an email but no user_id. Restrict this fallback
    # to records with no owner field; never use email to override another owner.
    email = str(user.get("email") or "").strip().lower()
    if email:
        clauses.append({
            "$and": [
                {"email": email},
                {"$or": [{"user_id": {"$exists": False}}, {"user_id": None}]},
            ]
        })

    return {"$or": clauses}


def _serialize_address(doc: dict) -> dict:
    result = dict(doc)
    result["_id"] = str(result["_id"])
    if isinstance(result.get("user_id"), ObjectId):
        result["user_id"] = str(result["user_id"])

    # Keep the website's original full-address field. Add Android aliases
    # without changing or splitting the stored website address.
    result.setdefault("label", "Home")
    result.setdefault("house", result.get("address") or "")
    result.setdefault("street", "")
    result.setdefault("landmark", "")
    result.setdefault("is_default", False)
    return result


def _address_document(body: AddressBody, user: dict) -> dict:
    user_id = str(user["sub"])
    house = body.house.strip()
    street = body.street.strip()
    landmark = body.landmark.strip()

    if body.address and body.address.strip():
        full_address = body.address.strip()
    else:
        full_address = ", ".join(part for part in (house, street, landmark) if part)

    return {
        "user_id": ObjectId(user_id),
        "email": str(user.get("email") or "").strip().lower(),
        "label": body.label.strip() or "Home",
        "name": body.name.strip(),
        "phone": body.phone.strip(),
        "address": full_address,
        "house": house or (body.address or "").strip(),
        "street": street,
        "city": body.city.strip(),
        "state": body.state.strip() or "Telangana",
        "pincode": body.pincode.strip(),
        "landmark": landmark,
        "lat": body.lat,
        "lng": body.lng,
        "is_default": body.is_default,
    }


def _validate_body_owner(body: AddressBody, user: dict) -> None:
    if body.user_id and str(body.user_id) != str(user.get("sub")):
        raise HTTPException(status_code=403, detail="Address does not belong to this account")


async def _clear_default_for_owner(user: dict) -> None:
    await db.addresses.update_many(
        _owner_query(user),
        {"$set": {"is_default": False}},
    )


async def _get_owned_addresses(user: dict) -> list[dict]:
    cursor = db.addresses.find(_owner_query(user)).sort(
        [("is_default", -1), ("created_at", -1)]
    )
    results = []
    async for item in cursor:
        results.append(_serialize_address(item))
    return results


@router.get("/")
async def get_my_addresses(user: dict = Depends(get_current_user)):
    # Raw array matches the Android SavedAddresses page; Checkout accepts it too.
    return await _get_owned_addresses(user)


@router.get("/{user_id}")
async def get_addresses(user_id: str, user: dict = Depends(get_current_user)):
    if str(user.get("sub")) != str(user_id):
        raise HTTPException(status_code=403, detail="Address access denied")
    return {"addresses": await _get_owned_addresses(user)}


@router.post("/")
async def add_address(body: AddressBody, user: dict = Depends(get_current_user)):
    _validate_body_owner(body, user)
    doc = _address_document(body, user)
    if doc["is_default"]:
        await _clear_default_for_owner(user)

    doc["created_at"] = datetime.now(timezone.utc)
    result = await db.addresses.insert_one(doc)
    doc["_id"] = result.inserted_id
    return {"message": "Address saved", "address": _serialize_address(doc)}


@router.put("/{address_id}")
async def update_address(
    address_id: str,
    body: AddressBody,
    user: dict = Depends(get_current_user),
):
    _validate_body_owner(body, user)
    if not ObjectId.is_valid(address_id):
        raise HTTPException(status_code=400, detail="Invalid address ID")

    owner_filter = {"_id": ObjectId(address_id), **_owner_query(user)}
    existing = await db.addresses.find_one(owner_filter)
    if not existing:
        raise HTTPException(status_code=404, detail="Address not found")

    doc = _address_document(body, user)
    # Do not change the owner during an update.
    doc.pop("user_id", None)
    doc.pop("email", None)

    if doc["is_default"]:
        await _clear_default_for_owner(user)

    result = await db.addresses.update_one(
        owner_filter,
        {"$set": {**doc, "updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Address not found")

    updated = await db.addresses.find_one(owner_filter)
    return _serialize_address(updated)


@router.delete("/{address_id}")
async def delete_address(
    address_id: str,
    user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(address_id):
        raise HTTPException(status_code=400, detail="Invalid address ID")

    result = await db.addresses.delete_one(
        {"_id": ObjectId(address_id), **_owner_query(user)}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Address not found")
    return {"message": "Address deleted"}

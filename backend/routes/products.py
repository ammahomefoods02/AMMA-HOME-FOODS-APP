from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from models import Product
from middleware.admin_middleware import get_admin_user
from config import settings

router = APIRouter(prefix="/products", tags=["products"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def _category_matches(product: dict, requested: str | None) -> bool:
    if not requested:
        return True
    raw = str(product.get("category") or "").strip().lower()
    aliases = {
        "pickles": {"pickles", "pickle"},
        "pindi-vantalu": {"pindi-vantalu", "pindi vantalu", "snacks", "snack"},
    }
    return raw in aliases.get(requested.lower(), {requested.lower()})


def serialize_product(product: dict) -> dict:
    doc = dict(product)
    oid = doc.get("_id")
    doc["_id"] = str(oid) if oid is not None else str(doc.get("id") or "")
    doc["id"] = doc["_id"]

    images = doc.get("images")
    if isinstance(images, list):
        doc["image"] = next((str(x) for x in images if isinstance(x, str) and x.strip()), "")
    elif isinstance(images, str):
        doc["image"] = images
    else:
        doc["image"] = str(doc.get("image") or "")

    prices = doc.get("prices")
    variants = doc.get("variants")
    if not isinstance(prices, list) or not prices:
        prices = variants if isinstance(variants, list) else []
    if not isinstance(variants, list) or not variants:
        variants = prices
    doc["prices"] = prices
    doc["variants"] = variants
    doc["is_active"] = bool(doc.get("is_active", True))
    return doc


@router.get("")
async def list_products(category: str | None = None):
    products = []
    async for product in db.products.find({"is_active": True}).sort("name", 1):
        if _category_matches(product, category):
            products.append(serialize_product(product))
    return products


@router.get("/{product_id}")
async def get_product(product_id: str):
    product = None
    if ObjectId.is_valid(product_id):
        product = await db.products.find_one({"_id": ObjectId(product_id), "is_active": True})
    if not product:
        # Legacy app catalogue IDs remain readable, but website ObjectIds are canonical.
        product = await db.products.find_one({"id": product_id, "is_active": True})
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return serialize_product(product)


# App admin writes are deliberately disabled until their forms and validation are
# adapted to the website's full product document (prices, images, offers, etc.).
@router.post("", status_code=status.HTTP_409_CONFLICT)
async def create_product(body: Product, admin: dict = Depends(get_admin_user)):
    raise HTTPException(409, "Manage the shared product catalogue from the website admin to avoid creating incompatible product records.")


@router.put("/{product_id}", status_code=status.HTTP_409_CONFLICT)
async def update_product(product_id: str, body: Product, admin: dict = Depends(get_admin_user)):
    raise HTTPException(409, "Manage the shared product catalogue from the website admin to avoid overwriting website product fields.")


@router.patch("/{product_id}/status", status_code=status.HTTP_409_CONFLICT)
async def update_product_status(product_id: str, is_active: bool, admin: dict = Depends(get_admin_user)):
    raise HTTPException(409, "Change shared product availability from the website admin.")


@router.delete("/{product_id}", status_code=status.HTTP_409_CONFLICT)
async def delete_product(product_id: str, admin: dict = Depends(get_admin_user)):
    raise HTTPException(409, "Delete shared products from the website admin only.")

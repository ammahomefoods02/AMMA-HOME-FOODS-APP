from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError
from bson import ObjectId

from models import Product
from middleware.admin_middleware import get_admin_user
from config import settings


router = APIRouter(
    prefix="/products",
    tags=["products"],
)

db = AsyncIOMotorClient(
    settings.MONGODB_URL
)[settings.DATABASE_NAME]


def serialize_product(product: dict) -> dict:
    """Expose website catalogue products in the app's list-based shape."""
    mongo_id = str(product["_id"])
    product["_id"] = mongo_id
    product.setdefault("id", mongo_id)

    prices = product.get("prices")
    if isinstance(prices, dict):
        prices = [
            {"weight": str(weight), "price": price}
            for weight, price in prices.items()
        ]
        product["prices"] = prices

    variants = product.get("variants")
    if not isinstance(variants, list):
        variants = []

    if not variants and isinstance(prices, list):
        product["variants"] = prices
    elif not prices and variants:
        product["prices"] = variants

    return product


# ---------------------------------------------------------
# PUBLIC — GET ACTIVE PRODUCTS
# ---------------------------------------------------------

@router.get("")
async def list_products(category: str | None = None):
    query = {"is_active": True}

    if category:
        query["category"] = category

    products = []

    async for product in db.products.find(query):
        products.append(serialize_product(product))

    return products


@router.get("/new-arrivals")
async def list_new_arrivals(limit: int = 8):
    safe_limit = min(max(int(limit or 8), 1), 12)
    products = []
    cursor = db.products.find({"is_active": True}).sort([("created_at", -1), ("_id", -1)]).limit(safe_limit)
    async for product in cursor:
        products.append(serialize_product(product))
    return products


# ---------------------------------------------------------
# PUBLIC — GET ONE PRODUCT
# ---------------------------------------------------------

@router.get("/{product_id}")
async def get_product(product_id: str):
    lookup = [{"id": product_id}]
    if ObjectId.is_valid(product_id):
        lookup.append({"_id": ObjectId(product_id)})

    product = await db.products.find_one({
        "$or": lookup,
        "is_active": True,
    })

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    return serialize_product(product)


# ---------------------------------------------------------
# ADMIN — CREATE PRODUCT
# ---------------------------------------------------------

@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
)
async def create_product(
    body: Product,
    admin: dict = Depends(get_admin_user),
):
    existing = await db.products.find_one({
        "id": body.id
    })

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Product ID already exists",
        )

    product_data = body.model_dump()

    try:
        result = await db.products.insert_one(
            product_data
        )
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Product already exists",
        )

    return {
        "success": True,
        "message": "Product created successfully",
        "product_id": body.id,
        "_id": str(result.inserted_id),
    }


# ---------------------------------------------------------
# ADMIN — UPDATE PRODUCT
# ---------------------------------------------------------

@router.put("/{product_id}")
async def update_product(
    product_id: str,
    body: Product,
    admin: dict = Depends(get_admin_user),
):
    # Do not allow changing the product ID through this route.
    update_data = body.model_dump()
    update_data.pop("id", None)

    result = await db.products.update_one(
        {"id": product_id},
        {
            "$set": update_data
        },
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    return {
        "success": True,
        "message": "Product updated successfully",
    }


# ---------------------------------------------------------
# ADMIN — ACTIVATE / DEACTIVATE PRODUCT
# ---------------------------------------------------------

@router.patch("/{product_id}/status")
async def update_product_status(
    product_id: str,
    is_active: bool,
    admin: dict = Depends(get_admin_user),
):
    result = await db.products.update_one(
        {"id": product_id},
        {
            "$set": {
                "is_active": is_active
            }
        },
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    return {
        "success": True,
        "message": (
            "Product activated"
            if is_active
            else "Product deactivated"
        ),
        "is_active": is_active,
    }


# ---------------------------------------------------------
# ADMIN — DELETE PRODUCT
# ---------------------------------------------------------

@router.delete("/{product_id}")
async def delete_product(
    product_id: str,
    admin: dict = Depends(get_admin_user),
):
    result = await db.products.delete_one({
        "id": product_id
    })

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    return {
        "success": True,
        "message": "Product deleted successfully",
    }
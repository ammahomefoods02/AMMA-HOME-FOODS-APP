from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError
from bson import ObjectId

from models import Product
from middleware.admin_middleware import get_admin_user
from config import settings
from cache import get_cached_json, set_cached_json, invalidate_public_products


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
    cache_key = f"ahf:app:products:list:{(category or 'all').strip().lower()}"
    cached = await get_cached_json(cache_key)
    if cached is not None:
        return cached
    query = {"is_active": True}

    if category:
        query["category"] = category

    products = []

    async for product in db.products.find(query):
        products.append(serialize_product(product))

    await set_cached_json(cache_key, products, ttl_seconds=180)
    return products


# ---------------------------------------------------------
# PUBLIC — GET ONE PRODUCT
# ---------------------------------------------------------

@router.get("/{product_id}")
async def get_product(product_id: str):
    cache_key = f"ahf:app:products:detail:{product_id}"
    cached = await get_cached_json(cache_key)
    if cached is not None:
        return cached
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

    result = serialize_product(product)
    await set_cached_json(cache_key, result, ttl_seconds=180)
    return result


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

    await invalidate_public_products()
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

    await invalidate_public_products()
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

    await invalidate_public_products()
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

    await invalidate_public_products()
    return {
        "success": True,
        "message": "Product deleted successfully",
    }
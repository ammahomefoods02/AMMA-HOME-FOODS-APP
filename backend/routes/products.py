from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError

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
    product["_id"] = str(product["_id"])
    if not product.get("variants") and isinstance(product.get("prices"), list):
        product["variants"] = product["prices"]
    if not product.get("prices") and isinstance(product.get("variants"), list):
        product["prices"] = product["variants"]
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


# ---------------------------------------------------------
# PUBLIC — GET ONE PRODUCT
# ---------------------------------------------------------

@router.get("/{product_id}")
async def get_product(product_id: str):
    product = await db.products.find_one({
        "id": product_id,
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
import asyncio
import re
from pathlib import Path

from motor.motor_asyncio import AsyncIOMotorClient

from config import settings


PRODUCTS_FILE = (
    Path(__file__).resolve().parent.parent
    / "src"
    / "data"
    / "products.ts"
)


def extract_products():
    text = PRODUCTS_FILE.read_text(
        encoding="utf-8"
    )

    product_pattern = re.compile(
        r"\{\s*"
        r"id:\s*'([^']+)',\s*"
        r"name:\s*'([^']+)',\s*"
        r"subtitle:\s*'([^']*)',\s*"
        r"description:\s*'([^']*)',\s*"
        r"image:\s*'([^']+)',\s*"
        r"category:\s*'([^']+)',\s*"
        r"tags:\s*\[(.*?)\],\s*"
        r"variants:\s*\[(.*?)\],\s*"
        r"isVeg:\s*(true|false),\s*"
        r"rating:\s*([\d.]+),\s*"
        r"reviews:\s*(\d+),\s*"
        r"\}",
        re.DOTALL,
    )

    variant_pattern = re.compile(
        r"\{\s*weight:\s*'([^']+)',"
        r"\s*price:\s*(\d+)\s*\}"
    )

    products = []

    for match in product_pattern.finditer(text):
        (
            product_id,
            name,
            subtitle,
            description,
            image,
            category,
            tags_text,
            variants_text,
            is_veg,
            rating,
            reviews,
        ) = match.groups()

        tags = re.findall(
            r"'([^']+)'",
            tags_text
        )

        prices = [
            {
                "weight": weight,
                "price": int(price),
            }
            for weight, price
            in variant_pattern.findall(
                variants_text
            )
        ]

        backend_category = (
            "Pickles"
            if category == "pickles"
            else "Pindi Vantalu"
        )

        products.append(
            {
                "id": product_id,
                "name": name,
                "subtitle": subtitle,
                "description": description,
                "image": image,
                "category": backend_category,
                "tags": tags,

                # Backend expects prices
                "prices": prices,

                "is_active": True,

                # Keep useful frontend metadata too
                "isVeg": is_veg == "true",
                "rating": float(rating),
                "reviews": int(reviews),
            }
        )

    return products


async def main():
    products = extract_products()

    if not products:
        raise RuntimeError(
            "No products found in products.ts"
        )

    print(
        f"Found {len(products)} products."
    )

    client = AsyncIOMotorClient(
        settings.MONGODB_URL
    )

    db = client[settings.DATABASE_NAME]

    inserted = 0
    updated = 0

    try:
        for product in products:
            result = await db.products.update_one(
                {"id": product["id"]},
                {"$set": product},
                upsert=True,
            )

            if result.upserted_id:
                inserted += 1
            else:
                updated += 1

            print(
                f"✓ {product['name']}"
            )

        print()
        print("PRODUCT SEED COMPLETE")
        print(f"Inserted: {inserted}")
        print(f"Updated:  {updated}")
        print(
            f"Total:    {len(products)}"
        )

    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(main())
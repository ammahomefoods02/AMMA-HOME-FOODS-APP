"""Safely migrate legacy mobile records to the Website's ObjectId owner format.

Default mode is DRY RUN. Review the counts and take a database backup before
running with --apply. Only records whose string user_id matches an existing
users._id are changed. Records are never reassigned by email.
"""
import argparse
import asyncio

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient

from config import settings


async def main(apply_changes: bool) -> None:
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.DATABASE_NAME]

    known_users = {}
    async for account in db.users.find({}, {"email": 1, "name": 1, "full_name": 1, "phone": 1}):
        known_users[str(account["_id"])] = account

    counts = {
        "orders_matched": 0,
        "addresses_matched": 0,
        "orders_updated": 0,
        "addresses_updated": 0,
        "unmatched_records": 0,
    }

    for collection_name in ("orders", "addresses"):
        collection = db[collection_name]
        async for record in collection.find({"user_id": {"$type": "string"}}):
            raw_id = str(record.get("user_id") or "").strip()
            if not ObjectId.is_valid(raw_id) or raw_id not in known_users:
                counts["unmatched_records"] += 1
                continue

            account = known_users[raw_id]
            update = {"user_id": ObjectId(raw_id)}

            if collection_name == "orders":
                if not record.get("email") and account.get("email"):
                    update["email"] = str(account["email"]).strip().lower()
                customer_name = account.get("full_name") or account.get("name")
                if not record.get("customer_name") and customer_name:
                    update["customer_name"] = customer_name
                if not record.get("name") and customer_name:
                    update["name"] = customer_name
                if not record.get("phone") and account.get("phone"):
                    update["phone"] = account["phone"]
                counts["orders_matched"] += 1
            else:
                if not record.get("email") and account.get("email"):
                    update["email"] = str(account["email"]).strip().lower()
                counts["addresses_matched"] += 1

            if apply_changes:
                result = await collection.update_one(
                    {"_id": record["_id"], "user_id": raw_id},
                    {"$set": update},
                )
                if result.modified_count:
                    counts[f"{collection_name}_updated"] += 1

    print("MODE:", "APPLY" if apply_changes else "DRY RUN")
    print("RESULTS:", counts)
    if not apply_changes:
        print("No records were changed. Re-run with --apply only after backup and owner approval.")

    client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Apply the reviewed migration. Default is dry-run only.",
    )
    args = parser.parse_args()
    asyncio.run(main(args.apply))

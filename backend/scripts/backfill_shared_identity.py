"""Backfill email/name/phone on legacy orders and addresses from the shared users collection.
Run once against the SAME MongoDB database used by the Website and App.
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from config import settings

async def main():
    db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]
    users = {}
    async for u in db.users.find({}, {"email": 1, "full_name": 1, "phone": 1}):
        users[str(u["_id"])] = u
    changed_orders = changed_addresses = 0
    async for o in db.orders.find({"user_id": {"$exists": True}}):
        u = users.get(str(o.get("user_id")))
        if not u: continue
        update = {}
        if not o.get("email") and u.get("email"): update["email"] = str(u["email"]).lower()
        if not o.get("customer_name") and u.get("full_name"): update["customer_name"] = u["full_name"]
        if not o.get("name") and u.get("full_name"): update["name"] = u["full_name"]
        if not o.get("phone") and u.get("phone"): update["phone"] = u["phone"]
        if update:
            await db.orders.update_one({"_id": o["_id"]}, {"$set": update})
            changed_orders += 1
    async for a in db.addresses.find({"user_id": {"$exists": True}}):
        u = users.get(str(a.get("user_id")))
        if not u: continue
        if not a.get("email") and u.get("email"):
            await db.addresses.update_one({"_id": a["_id"]}, {"$set": {"email": str(u["email"]).lower()}})
            changed_addresses += 1
    print({"orders_updated": changed_orders, "addresses_updated": changed_addresses})
    await db.client.close()

if __name__ == "__main__": asyncio.run(main())

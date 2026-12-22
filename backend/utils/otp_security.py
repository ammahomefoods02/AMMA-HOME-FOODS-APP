"""Short-lived, single-use email OTP helpers for the legacy API.

OTP values are never stored in plaintext. Verification attempts and consumption
are guarded by conditional MongoDB updates so concurrent requests cannot reuse
a successful code.
"""
import secrets


MAX_OTP_ATTEMPTS = 5


async def issue_otp(collection, email, fields, password_context, now, expires_at):
    otp = f"{secrets.randbelow(900000) + 100000:06d}"
    await collection.delete_many({"email": email})
    record = {
        **fields,
        "email": email,
        "otp_hash": password_context.hash(otp),
        "verification_attempts": 0,
        "expires_at": expires_at,
        "used": False,
        "created_at": now,
    }
    await collection.insert_one(record)
    return otp


async def consume_otp(collection, email, otp, password_context, now):
    record = await collection.find_one({
        "email": email,
        "used": False,
        "expires_at": {"$gt": now},
    })
    if not record or int(record.get("verification_attempts", 0)) >= MAX_OTP_ATTEMPTS:
        raise ValueError("Invalid or expired OTP")

    try:
        valid = bool(record.get("otp_hash")) and password_context.verify(otp, record["otp_hash"])
    except Exception:
        valid = False

    if not valid:
        await collection.update_one(
            {
                "_id": record["_id"],
                "used": False,
                "expires_at": {"$gt": now},
                "verification_attempts": {"$lt": MAX_OTP_ATTEMPTS},
            },
            {"$inc": {"verification_attempts": 1}},
        )
        await collection.update_one(
            {
                "_id": record["_id"],
                "used": False,
                "verification_attempts": {"$gte": MAX_OTP_ATTEMPTS},
            },
            {"$set": {"used": True, "locked_at": now}},
        )
        raise ValueError("Invalid or expired OTP")

    consumed = await collection.update_one(
        {
            "_id": record["_id"],
            "used": False,
            "expires_at": {"$gt": now},
            "verification_attempts": {"$lt": MAX_OTP_ATTEMPTS},
        },
        {"$set": {"used": True, "used_at": now}},
    )
    if not getattr(consumed, "matched_count", 0):
        raise ValueError("Invalid or expired OTP")
    return record

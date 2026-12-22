import unittest
from datetime import datetime, timedelta, timezone

from utils.otp_security import issue_otp, consume_otp, MAX_OTP_ATTEMPTS


class FakePasswordContext:
    def hash(self, value):
        return "fake-hash:" + value

    def verify(self, value, hashed):
        return hashed == "fake-hash:" + value


class FakeResult:
    def __init__(self, matched_count):
        self.matched_count = matched_count


class FakeCollection:
    def __init__(self):
        self.record = None

    async def delete_many(self, query):
        if self.record and self.record.get("email") == query.get("email"):
            self.record = None

    async def insert_one(self, record):
        self.record = {"_id": "otp-record", **dict(record)}

    async def find_one(self, query):
        r = self.record
        if not r or r.get("email") != query.get("email") or r.get("used") is not False:
            return None
        if not r.get("expires_at") > query["expires_at"]["$gt"]:
            return None
        return dict(r)

    async def update_one(self, query, update):
        r = self.record
        if not r or r.get("_id") != query.get("_id") or r.get("used") is not False:
            return FakeResult(0)
        if "expires_at" in query and not r.get("expires_at") > query["expires_at"]["$gt"]:
            return FakeResult(0)
        for field, condition in query.items():
            if isinstance(condition, dict) and "$lt" in condition:
                if r.get(field, 0) >= condition["$lt"]:
                    return FakeResult(0)
            elif isinstance(condition, dict) and "$gte" in condition:
                if r.get(field, 0) < condition["$gte"]:
                    return FakeResult(0)
        for field, value in update.get("$inc", {}).items():
            r[field] = r.get(field, 0) + value
        r.update(update.get("$set", {}))
        return FakeResult(1)


class OtpSecurityTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.now = datetime.now(timezone.utc)
        self.collection = FakeCollection()
        self.password_context = FakePasswordContext()

    async def test_otp_is_hashed_and_consumed_once(self):
        otp = await issue_otp(
            self.collection, "customer@example.com", {"purpose": "signup"},
            self.password_context, self.now, self.now + timedelta(minutes=10),
        )
        self.assertEqual(len(otp), 6)
        self.assertNotIn("otp", self.collection.record)
        self.assertNotEqual(self.collection.record["otp_hash"], otp)
        await consume_otp(self.collection, "customer@example.com", otp, self.password_context, self.now)
        self.assertTrue(self.collection.record["used"])
        with self.assertRaises(ValueError):
            await consume_otp(self.collection, "customer@example.com", otp, self.password_context, self.now)

    async def test_wrong_attempts_are_limited_and_lock_record(self):
        otp = await issue_otp(
            self.collection, "customer@example.com", {}, self.password_context,
            self.now, self.now + timedelta(minutes=10),
        )
        for _ in range(MAX_OTP_ATTEMPTS):
            with self.assertRaises(ValueError):
                await consume_otp(self.collection, "customer@example.com", "000000" if otp != "000000" else "111111", self.password_context, self.now)
        self.assertEqual(self.collection.record["verification_attempts"], MAX_OTP_ATTEMPTS)
        self.assertTrue(self.collection.record["used"])

    async def test_expired_otp_is_rejected(self):
        otp = await issue_otp(
            self.collection, "customer@example.com", {}, self.password_context,
            self.now - timedelta(minutes=11), self.now - timedelta(minutes=1),
        )
        with self.assertRaises(ValueError):
            await consume_otp(self.collection, "customer@example.com", otp, self.password_context, self.now)


if __name__ == "__main__":
    unittest.main()

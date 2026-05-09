from fastapi import APIRouter
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime
from models import ContactForm
from config import settings

router = APIRouter(prefix="/contact", tags=["contact"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

@router.post("")
async def submit(body: ContactForm):
    await db.contacts.insert_one({**body.model_dump(), "created_at": datetime.utcnow()})
    return {"ok": True}

from copy import deepcopy
from datetime import datetime, timezone
from fastapi import APIRouter, Body, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient

from config import settings
from middleware.admin_middleware import get_admin_user

router = APIRouter(tags=["home-content"])
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]

DEFAULT_HOME_CONTENT = {
    "enabled": True,
    "carousel_enabled": True,
    "offers_enabled": True,
    "new_arrivals_enabled": True,
    "new_arrivals_title": "Just Arrived",
    "slides": [{
        "id": "welcome-banner",
        "type": "banner",
        "enabled": True,
        "image_url": "https://www.ammahomepickles.in/assets/hero-pickles-BoanxIPh.jpg",
        "badge": "Loved by home-food lovers",
        "title": "Homemade taste, beautifully packed.",
        "subtitle": "Authentic Telangana flavours prepared with care.",
        "cta_text": "Explore Pickles",
        "target_path": "/pickles",
    }],
}


def public_content(document):
    data = deepcopy(DEFAULT_HOME_CONTENT)
    if document:
        for key in data:
            if key in document:
                data[key] = document[key]
    data.pop("_id", None)
    data.pop("key", None)
    return data


def clean_text(value, fallback="", limit=180):
    return str(value if value is not None else fallback).strip()[:limit]


def clean_content(payload):
    if not isinstance(payload, dict):
        raise HTTPException(400, "Invalid home content.")
    raw_slides = payload.get("slides", [])
    if not isinstance(raw_slides, list) or len(raw_slides) > 12:
        raise HTTPException(400, "Add up to 12 home slides.")
    slides = []
    for index, raw in enumerate(raw_slides):
        if not isinstance(raw, dict):
            continue
        image_url = clean_text(raw.get("image_url"), limit=1000)
        if not image_url.startswith(("https://", "http://")):
            raise HTTPException(400, f"Slide {index + 1}: enter a valid image URL.")
        target_path = clean_text(raw.get("target_path"), "/pickles", 240)
        if not target_path.startswith("/") or target_path.startswith("//"):
            target_path = "/pickles"
        slide_type = "offer" if raw.get("type") == "offer" else "banner"
        slides.append({
            "id": clean_text(raw.get("id"), f"home-slide-{index + 1}", 80) or f"home-slide-{index + 1}",
            "type": slide_type,
            "enabled": bool(raw.get("enabled", True)),
            "image_url": image_url,
            "badge": clean_text(raw.get("badge"), "", 60),
            "title": clean_text(raw.get("title"), "Amma Home Foods", 90),
            "subtitle": clean_text(raw.get("subtitle"), "", 180),
            "cta_text": clean_text(raw.get("cta_text"), "Explore", 32),
            "target_path": target_path,
        })
    return {
        "enabled": bool(payload.get("enabled", True)),
        "carousel_enabled": bool(payload.get("carousel_enabled", True)),
        "offers_enabled": bool(payload.get("offers_enabled", True)),
        "new_arrivals_enabled": bool(payload.get("new_arrivals_enabled", True)),
        "new_arrivals_title": clean_text(payload.get("new_arrivals_title"), "Just Arrived", 60) or "Just Arrived",
        "slides": slides,
    }


@router.get("/home-content")
async def get_public_home_content():
    document = await db.settings.find_one({"key": "home_content"})
    return public_content(document)


@router.get("/admin/home-content")
async def get_admin_home_content(admin: dict = Depends(get_admin_user)):
    document = await db.settings.find_one({"key": "home_content"})
    return public_content(document)


@router.put("/admin/home-content")
async def update_admin_home_content(payload: dict = Body(...), admin: dict = Depends(get_admin_user)):
    content = clean_content(payload)
    content.update({"key": "home_content", "updated_at": datetime.now(timezone.utc)})
    await db.settings.update_one(
        {"key": "home_content"},
        {"$set": content},
        upsert=True,
    )
    return public_content(content)

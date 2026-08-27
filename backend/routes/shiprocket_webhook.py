from datetime import datetime, timezone

from fastapi import (
    APIRouter,
    Request,
    Depends,
    HTTPException,
)

from motor.motor_asyncio import AsyncIOMotorClient

from config import settings
from middleware.auth_middleware import get_current_user
from utils.shiprocket_service import track_shiprocket_awb


router = APIRouter(
    prefix="/shiprocket",
    tags=["shiprocket"],
)

db = AsyncIOMotorClient(
    settings.MONGODB_URL
)[settings.DATABASE_NAME]


def utc_now():
    return datetime.now(timezone.utc)


def normalize_delivery_status(status: str) -> str:
    value = str(status or "").strip().lower()

    if "delivered" in value:
        return "delivered"

    if (
        "out for delivery" in value
        or "ofd" in value
    ):
        return "out_for_delivery"

    if (
        "reached at destination" in value
        or "destination hub" in value
        or "reached destination" in value
        or "rad" in value
    ):
        return "reached_destination"

    if (
        "in transit" in value
        or "shipped" in value
        or "transit" in value
    ):
        return "in_transit"

    if (
        "picked up" in value
        or "pickup done" in value
        or "picked" in value
    ):
        return "picked_up"

    if (
        "awb assigned" in value
        or "ready to ship" in value
        or "new" == value
    ):
        return "awb_assigned"

    return "confirmed"


def extract_tracking_data(payload: dict) -> dict:
    tracking_data = payload.get(
        "tracking_data",
        payload,
    )

    if not isinstance(tracking_data, dict):
        tracking_data = {}

    shipment_track = tracking_data.get(
        "shipment_track"
    ) or []

    activities = tracking_data.get(
        "shipment_track_activities"
    ) or []

    latest_activity = {}

    if (
        isinstance(activities, list)
        and activities
        and isinstance(activities[0], dict)
    ):
        latest_activity = activities[0]

    current_status = (
        tracking_data.get("shipment_status")
        or tracking_data.get("current_status")
        or tracking_data.get("status")
        or latest_activity.get("activity")
        or ""
    )

    current_location = (
        latest_activity.get("location")
        or tracking_data.get("current_location")
        or tracking_data.get("location")
        or ""
    )

    estimated_delivery = (
        tracking_data.get("etd")
        or tracking_data.get("edd")
        or tracking_data.get(
            "estimated_delivery_date"
        )
        or ""
    )

    courier_name = (
        tracking_data.get("courier_name")
        or tracking_data.get("courier")
        or ""
    )

    return {
        "tracking_data": tracking_data,
        "shipment_track": shipment_track,
        "activities": activities,
        "current_status": current_status,
        "current_location": current_location,
        "estimated_delivery": estimated_delivery,
        "courier_name": courier_name,
    }


@router.post("/webhook")
async def shiprocket_webhook(
    request: Request
):
    token = request.headers.get(
        "x-api-key"
    )

    if (
        not settings.SHIPROCKET_WEBHOOK_TOKEN
        or token
        != settings.SHIPROCKET_WEBHOOK_TOKEN
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid webhook token",
        )

    data = await request.json()

    awb = str(
        data.get("awb")
        or data.get("awb_code")
        or ""
    ).strip()

    if not awb:
        return {
            "success": True,
            "ignored": True,
        }

    current_status = (
        data.get("current_status")
        or data.get("status")
        or ""
    )

    current_location = (
        data.get("current_location")
        or data.get("location")
        or data.get("city")
        or ""
    )

    estimated_delivery = (
        data.get("etd")
        or data.get("edd")
        or data.get(
            "estimated_delivery_date"
        )
        or ""
    )

    courier_name = (
        data.get("courier_name")
        or data.get("courier")
        or ""
    )

    normalized_status = (
        normalize_delivery_status(
            current_status
        )
    )

    order = await db.orders.find_one(
        {
            "awb_code": awb
        }
    )

    if not order:
        return {
            "success": True,
            "ignored": True,
        }

    update_fields = {
        "status": normalized_status,
        "shipment_status":
            current_status,
        "current_location":
            current_location,
        "estimated_delivery":
            estimated_delivery,
        "last_tracking_update":
            utc_now(),
        "shiprocket_webhook_last":
            data,
    }

    if courier_name:
        update_fields[
            "courier_name"
        ] = courier_name

    history_entry = {
        "status": current_status,
        "normalized_status":
            normalized_status,
        "location":
            current_location,
        "timestamp":
            utc_now(),
    }

    await db.orders.update_one(
        {
            "_id": order["_id"]
        },
        {
            "$set": update_fields,
            "$push": {
                "delivery_history":
                    history_entry
            },
        },
    )

    return {
        "success": True
    }


@router.get("/track/{awb_code}")
async def track_awb(
    awb_code: str,
    user: dict = Depends(
        get_current_user
    ),
):
    awb_code = str(
        awb_code or ""
    ).strip()

    if not awb_code:
        raise HTTPException(
            status_code=400,
            detail="AWB number is required",
        )

    order = await db.orders.find_one(
        {
            "awb_code": awb_code,
            "user_id": str(
                user["sub"]
            ),
        }
    )

    if not order:
        raise HTTPException(
            status_code=404,
            detail=(
                "AWB not found for "
                "this account"
            ),
        )

    result = track_shiprocket_awb(
        awb_code
    )

    if not result.get("success"):
        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to load "
                "live shipment tracking"
            ),
        )

    raw = result.get("data") or {}

    parsed = extract_tracking_data(
        raw
    )

    normalized_status = (
        normalize_delivery_status(
            parsed[
                "current_status"
            ]
        )
    )

    update_fields = {
        "status":
            normalized_status,
        "shipment_status":
            parsed[
                "current_status"
            ],
        "current_location":
            parsed[
                "current_location"
            ],
        "estimated_delivery":
            parsed[
                "estimated_delivery"
            ],
        "last_tracking_update":
            utc_now(),
        "shiprocket_tracking_last":
            raw,
    }

    if parsed["courier_name"]:
        update_fields[
            "courier_name"
        ] = parsed[
            "courier_name"
        ]

    await db.orders.update_one(
        {
            "_id": order["_id"]
        },
        {
            "$set":
                update_fields
        },
    )

    return {
        "success": True,

        "order_number":
            order.get(
                "order_number"
            ),

        "awb_code":
            awb_code,

        "courier_name":
            parsed[
                "courier_name"
            ]
            or order.get(
                "courier_name",
                "",
            ),

        "status":
            normalized_status,

        "current_status":
            parsed[
                "current_status"
            ],

        "current_location":
            parsed[
                "current_location"
            ],

        "estimated_delivery":
            parsed[
                "estimated_delivery"
            ],

        "last_update":
            utc_now(),

        "activities":
            parsed[
                "activities"
            ],

        "shipment_track":
            parsed[
                "shipment_track"
            ],
    }

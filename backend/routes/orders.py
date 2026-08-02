from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime
from bson import ObjectId
import random

from models import OrderCreate, RazorpayVerify
from middleware.auth_middleware import get_current_user
from utils.razorpay_handler import create_order, verify_signature
from utils.sms_service import send_order_sms
from utils.invoice_generator import create_order_pdfs
from utils.email_service import send_order_email_with_pdfs
from utils.shiprocket_service import create_shiprocket_order
from config import settings

router = APIRouter(prefix="/orders", tags=["orders"])

db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


def order_number():
    return "AHP" + datetime.utcnow().strftime("%y%m%d") + str(random.randint(1000, 9999))


@router.post("")
async def place_order(body: OrderCreate, user: dict = Depends(get_current_user)):

    total = sum(i.price * i.quantity for i in body.items)
    on = order_number()

    doc = {
        "user_id": user["sub"],
        "order_number": on,
        "total_amount": total,
        "items": [i.model_dump() for i in body.items],
        "shipping": body.shipping.model_dump(),
        "payment_method": body.payment_method,
        "payment_status": "pending",
        "status": "pending",
        "notes": body.notes,
        "created_at": datetime.utcnow(),
    }

    # Razorpay Order
    if body.payment_method == "razorpay":
        rz = create_order(total, on)
        if rz:
            doc["razorpay_order_id"] = rz["id"]

    result = await db.orders.insert_one(doc)

    saved = await db.orders.find_one(
        {"_id": result.inserted_id}
    )

    # Shiprocket (COD Orders)
    if body.payment_method == "cod":
        try:
            shiprocket = create_shiprocket_order(saved)

            if shiprocket:
                await db.orders.update_one(
                    {"_id": result.inserted_id},
                    {
                        "$set": {
                            "shiprocket_response": shiprocket
                        }
                    },
                )

        except Exception as e:
            print("SHIPROCKET ERROR:", e)

    await db.cart.delete_many(
        {"user_id": user["sub"]}
    )

    # COD Invoice + Email
    if body.payment_method == "cod":
        try:

            saved = await db.orders.find_one(
                {"_id": result.inserted_id}
            )

            pdfs = create_order_pdfs(saved)

            await db.orders.update_one(
                {"_id": result.inserted_id},
                {
                    "$set": {
                        "invoices": pdfs,
                        "invoice": pdfs["invoice"]
                    }
                },
            )

            send_order_email_with_pdfs(
                user["email"],
                user.get("full_name")
                or user.get("name")
                or user.get("email")
                or "Customer",
                on,
                total,
                doc["items"],
                body.shipping.address,
                "cod",
                "confirmed",
                pdfs,
            )

        except Exception as e:
            print("EMAIL/PDF ERROR:", e)

    try:
        send_order_sms(
            body.shipping.phone,
            on,
            total
        )

    except Exception as e:
        print("SMS ERROR:", e)

    return {
        "id": str(result.inserted_id),
        "order_number": on,
        "razorpay_order_id": doc.get("razorpay_order_id"),
        "key_id": settings.RAZORPAY_KEY_ID,
    }


@router.get("")
async def my_orders(user: dict = Depends(get_current_user)):

    items = []

    async for o in db.orders.find(
        {"user_id": user["sub"]}
    ).sort("created_at", -1):

        o["_id"] = str(o["_id"])
        items.append(o)

    return items


@router.get("/{order_id}")
async def get_order(
    order_id: str,
    user: dict = Depends(get_current_user),
):

    order = await db.orders.find_one(
        {
            "_id": ObjectId(order_id),
            "user_id": user["sub"],
        }
    )

    if not order:
        raise HTTPException(404)

    order["_id"] = str(order["_id"])

    return order


@router.post("/verify-payment")
async def verify_payment(
    body: RazorpayVerify,
    user: dict = Depends(get_current_user),
):

    ok = verify_signature(
        body.razorpay_order_id,
        body.razorpay_payment_id,
        body.razorpay_signature,
    )

    await db.orders.update_one(
        {
            "_id": ObjectId(body.order_id),
            "user_id": user["sub"],
        },
        {
            "$set": {
                "razorpay_payment_id": body.razorpay_payment_id,
                "payment_status": "paid" if ok else "failed",
                "status": "confirmed" if ok else "pending",
            }
        },
    )

    if ok:

        try:

            order = await db.orders.find_one(
                {"_id": ObjectId(body.order_id)}
            )

            # Shiprocket (Prepaid Orders)

            shiprocket = create_shiprocket_order(order)

            if shiprocket:

                await db.orders.update_one(
                    {"_id": ObjectId(body.order_id)},
                    {
                        "$set": {
                            "shiprocket_response": shiprocket
                        }
                    },
                )

            pdfs = create_order_pdfs(order)

            await db.orders.update_one(
                {"_id": ObjectId(body.order_id)},
                {
                    "$set": {
                        "invoices": pdfs,
                        "invoice": pdfs["invoice"],
                    }
                },
            )

            send_order_email_with_pdfs(
                user["email"],
                user.get("full_name")
                or user.get("name")
                or user.get("email")
                or "Customer",
                order["order_number"],
                order["total_amount"],
                order["items"],
                order["shipping"]["address"],
                "razorpay",
                "paid",
                pdfs,
            )

        except Exception as e:
            print("RAZORPAY EMAIL/PDF/SHIPROCKET ERROR:", e)

    return {
        "verified": ok
    }
from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone
from bson import ObjectId
import random

from models import OrderCreate, RazorpayVerify
from middleware.auth_middleware import get_current_user
from utils.razorpay_handler import create_order, verify_signature
from utils.sms_service import send_order_sms
from utils.invoice_generator import create_order_pdfs
from utils.email_service import send_order_email_with_pdfs
from utils.admin_order_alert import send_admin_order_alert
from utils.shiprocket_service import (
    create_shiprocket_order,
    assign_shiprocket_awb,
)
from config import settings


router = APIRouter(
    prefix="/orders",
    tags=["orders"],
)


db = AsyncIOMotorClient(
    settings.MONGODB_URL
)[settings.DATABASE_NAME]


def utc_now():
    return datetime.now(timezone.utc)


def order_number():
    return (
        "AHP"
        + datetime.now(timezone.utc).strftime("%y%m%d")
        + str(random.randint(1000, 9999))
    )


def serialize_order(order: dict) -> dict:
    if not order:
        return order

    if "_id" in order:
        order["_id"] = str(order["_id"])

    return order


def get_user_name(user: dict) -> str:
    return (
        user.get("full_name")
        or user.get("name")
        or user.get("email")
        or "Customer"
    )


# ============================================================
# PLACE ORDER
# ============================================================

@router.post("")
async def place_order(
    body: OrderCreate,
    user: dict = Depends(get_current_user),
):
    try:
        total = sum(
            item.price * item.quantity
            for item in body.items
        )

        order_no = order_number()

        payment_method = (
            str(body.payment_method)
            .strip()
            .lower()
        )

        if payment_method not in {
            "cod",
            "razorpay",
        }:
            raise HTTPException(
                status_code=400,
                detail="Invalid payment method",
            )

        doc = {
            "user_id": str(user["sub"]),
            "order_number": order_no,
            "total_amount": total,
            "items": [
                item.model_dump()
                for item in body.items
            ],
            "shipping": body.shipping.model_dump(),
            "payment_method": payment_method,
            "payment_status": "pending",
            "status": "pending",
            "notes": body.notes or "",
            "created_at": utc_now(),
            "updated_at": utc_now(),
        }

        # ====================================================
        # CREATE RAZORPAY ORDER
        # ====================================================

        if payment_method == "razorpay":
            try:
                razorpay_order = create_order(
                    total,
                    order_no,
                )

                if not razorpay_order:
                    raise HTTPException(
                        status_code=500,
                        detail="Unable to create Razorpay order",
                    )

                doc["razorpay_order_id"] = (
                    razorpay_order["id"]
                )

            except HTTPException:
                raise

            except Exception as error:
                print(
                    "RAZORPAY CREATE ERROR:",
                    error,
                )

                raise HTTPException(
                    status_code=500,
                    detail="Unable to create Razorpay order",
                )

        # ====================================================
        # SAVE ORDER TO MONGODB
        # ====================================================

        result = await db.orders.insert_one(
            doc
        )

        order_id = result.inserted_id

        saved = await db.orders.find_one(
            {
                "_id": order_id,
            }
        )

        if not saved:
            raise HTTPException(
                status_code=500,
                detail="Order could not be saved",
            )

        # ====================================================
        # COD ORDER
        # ====================================================

        if payment_method == "cod":

            await db.orders.update_one(
                {
                    "_id": order_id,
                },
                {
                    "$set": {
                        "status": "confirmed",
                        "payment_status": "pending",
                        "updated_at": utc_now(),
                    }
                },
            )

            saved = await db.orders.find_one(
                {
                    "_id": order_id,
                }
            )

            if not saved:
                raise HTTPException(
                    status_code=500,
                    detail="Order could not be loaded",
                )

            # =================================================
            # SHIPROCKET
            # =================================================

            try:
                shiprocket = (
                    create_shiprocket_order(
                        saved
                    )
                )

                if shiprocket:
                    shiprocket_order_id = (
                        shiprocket.get("order_id")
                        or shiprocket.get("id")
                    )

                    shipment_id = (
                        shiprocket.get("shipment_id")
                        or shiprocket.get("shipmentId")
                    )

                    awb_code = (
                        shiprocket.get("awb_code")
                        or shiprocket.get("awb")
                        or ""
                    )

                    courier_name = (
                        shiprocket.get("courier_name")
                        or shiprocket.get("courier")
                        or ""
                    )

                    awb_response = None

                    # Create/assign AWB after Shiprocket shipment creation.
                    if shipment_id and not awb_code:
                        try:
                            awb_response = assign_shiprocket_awb(
                                shipment_id
                            )

                            if (
                                isinstance(awb_response, dict)
                                and awb_response.get("success") is not False
                            ):
                                awb_data = (
                                    awb_response.get("response")
                                    if isinstance(
                                        awb_response.get("response"),
                                        dict,
                                    )
                                    else awb_response
                                )

                                awb_code = (
                                    awb_data.get("awb_code")
                                    or awb_data.get("awb")
                                    or awb_code
                                )

                                courier_name = (
                                    awb_data.get("courier_name")
                                    or awb_data.get("courier")
                                    or courier_name
                                )

                        except Exception as awb_error:
                            print(
                                "SHIPROCKET AWB ASSIGN ERROR:",
                                awb_error,
                            )

                    update_fields = {
                        "shiprocket_response": shiprocket,
                        "delivery_provider": "shiprocket",
                    }

                    if awb_response is not None:
                        update_fields["shiprocket_awb_response"] = (
                            awb_response
                        )

                    if shiprocket_order_id:
                        update_fields["shiprocket_order_id"] = (
                            shiprocket_order_id
                        )

                    if shipment_id:
                        update_fields["shipment_id"] = shipment_id

                    if awb_code:
                        update_fields["awb_code"] = str(awb_code)

                    if courier_name:
                        update_fields["courier_name"] = courier_name

                    await db.orders.update_one(
                        {
                            "_id": order_id,
                        },
                        {
                            "$set": update_fields
                        },
                    )

                    print(
                        "SHIPROCKET COD SAVED:",
                        {
                            "order_id": shiprocket_order_id,
                            "shipment_id": shipment_id,
                            "awb_code": awb_code,
                        },
                    )

            except Exception as error:
                print(
                    "SHIPROCKET COD ERROR:",
                    error,
                )

            # =================================================
            # GENERATE COD INVOICE
            # =================================================

            pdfs = None

            try:
                pdfs = create_order_pdfs(
                    saved
                )

                if pdfs:
                    await db.orders.update_one(
                        {
                            "_id": order_id,
                        },
                        {
                            "$set": {
                                "invoices": pdfs,
                                "invoice": pdfs.get(
                                    "invoice"
                                ),
                            }
                        },
                    )

                    print(
                        "COD INVOICE CREATED:",
                        order_no,
                    )

            except Exception as error:
                print(
                    "COD INVOICE ERROR:",
                    error,
                )

            # =================================================
            # CUSTOMER COD EMAIL
            # Independent from admin alert
            # =================================================

            if pdfs:
                try:
                    send_order_email_with_pdfs(
                        user["email"],
                        get_user_name(user),
                        order_no,
                        total,
                        saved["items"],
                        saved["shipping"].get(
                            "address",
                            "",
                        ),
                        "cod",
                        "confirmed",
                        pdfs,
                    )

                    print(
                        "CUSTOMER ORDER EMAIL SENT:",
                        order_no,
                        user.get(
                            "email",
                            "",
                        ),
                    )

                except Exception as error:
                    print(
                        "CUSTOMER ORDER EMAIL ERROR:",
                        error,
                    )

            # =================================================
            # ADMIN COD ORDER ALERT
            # Completely independent
            # =================================================

            try:
                print(
                    "ADMIN ORDER ALERT START:",
                    order_no,
                )

                send_admin_order_alert(
                    order_number=order_no,
                    customer_name=get_user_name(
                        user
                    ),
                    customer_email=user.get(
                        "email",
                        "",
                    ),
                    customer_phone=(
                        saved["shipping"].get(
                            "phone",
                            "",
                        )
                    ),
                    total_amount=float(
                        total
                    ),
                    payment_method="cod",
                    payment_status="pending",
                    shipping=saved["shipping"],
                    items=saved["items"],
                )

                print(
                    "ADMIN ORDER ALERT FINISHED:",
                    order_no,
                )

            except Exception as error:
                print(
                    "ADMIN ORDER ALERT CALL ERROR:",
                    error,
                )

        # ====================================================
        # CLEAR CART
        # ====================================================

        try:
            await db.cart.delete_many(
                {
                    "user_id": str(
                        user["sub"]
                    )
                }
            )

        except Exception as error:
            print(
                "CART CLEAR ERROR:",
                error,
            )

        # ====================================================
        # SMS
        # ====================================================

        try:
            send_order_sms(
                body.shipping.phone,
                order_no,
                total,
            )

        except Exception as error:
            print(
                "SMS ERROR:",
                error,
            )

        # ====================================================
        # RETURN ORDER
        # ====================================================

        return {
            "id": str(order_id),
            "order_number": order_no,
            "razorpay_order_id": doc.get(
                "razorpay_order_id"
            ),
            "key_id": (
                settings.RAZORPAY_KEY_ID
                if payment_method == "razorpay"
                else None
            ),
        }

    except HTTPException:
        raise

    except Exception as error:
        print(
            "PLACE ORDER ERROR:",
            error,
        )

        raise HTTPException(
            status_code=500,
            detail="Order placement failed",
        )


# ============================================================
# MY ORDERS
# ============================================================

@router.get("")
async def my_orders(
    user: dict = Depends(get_current_user),
):
    try:
        orders = []

        async for order in (
            db.orders.find(
                {
                    "user_id": str(
                        user["sub"]
                    )
                }
            )
            .sort(
                "created_at",
                -1,
            )
        ):
            orders.append(
                serialize_order(
                    order
                )
            )

        return orders

    except Exception as error:
        print(
            "GET ORDERS ERROR:",
            error,
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to fetch orders",
        )


# ============================================================
# GET ONE ORDER
# ============================================================

@router.get("/{order_id}")
async def get_order(
    order_id: str,
    user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(
        order_id
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid order ID",
        )

    try:
        order = await db.orders.find_one(
            {
                "_id": ObjectId(
                    order_id
                ),
                "user_id": str(
                    user["sub"]
                ),
            }
        )

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Order not found",
            )

        return serialize_order(
            order
        )

    except HTTPException:
        raise

    except Exception as error:
        print(
            "GET ORDER ERROR:",
            error,
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to fetch order",
        )


# ============================================================
# VERIFY RAZORPAY PAYMENT
# ============================================================

@router.post("/verify-payment")
async def verify_payment(
    body: RazorpayVerify,
    user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(
        body.order_id
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid order ID",
        )

    order_object_id = ObjectId(
        body.order_id
    )

    # ========================================================
    # VERIFY SIGNATURE
    # ========================================================

    try:
        verified = verify_signature(
            body.razorpay_order_id,
            body.razorpay_payment_id,
            body.razorpay_signature,
        )

    except Exception as error:
        print(
            "RAZORPAY VERIFY ERROR:",
            error,
        )

        verified = False

    # ========================================================
    # UPDATE PAYMENT
    # ========================================================

    update_result = await db.orders.update_one(
        {
            "_id": order_object_id,
            "user_id": str(
                user["sub"]
            ),
        },
        {
            "$set": {
                "razorpay_payment_id":
                    body.razorpay_payment_id,

                "payment_status": (
                    "paid"
                    if verified
                    else "failed"
                ),

                "status": (
                    "confirmed"
                    if verified
                    else "pending"
                ),

                "updated_at": utc_now(),
            }
        },
    )

    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    # ========================================================
    # SUCCESSFUL PAYMENT
    # ========================================================

    if verified:
        try:
            order = await db.orders.find_one(
                {
                    "_id": order_object_id,
                    "user_id": str(
                        user["sub"]
                    ),
                }
            )

            if not order:
                raise HTTPException(
                    status_code=404,
                    detail="Order not found",
                )

            # =================================================
            # SHIPROCKET
            # =================================================

            try:
                shiprocket = (
                    create_shiprocket_order(
                        order
                    )
                )

                if shiprocket:
                    shiprocket_order_id = (
                        shiprocket.get("order_id")
                        or shiprocket.get("id")
                    )

                    shipment_id = (
                        shiprocket.get("shipment_id")
                        or shiprocket.get("shipmentId")
                    )

                    awb_code = (
                        shiprocket.get("awb_code")
                        or shiprocket.get("awb")
                        or ""
                    )

                    courier_name = (
                        shiprocket.get("courier_name")
                        or shiprocket.get("courier")
                        or ""
                    )

                    awb_response = None

                    # Create/assign AWB after Shiprocket shipment creation.
                    if shipment_id and not awb_code:
                        try:
                            awb_response = assign_shiprocket_awb(
                                shipment_id
                            )

                            if (
                                isinstance(awb_response, dict)
                                and awb_response.get("success") is not False
                            ):
                                awb_data = (
                                    awb_response.get("response")
                                    if isinstance(
                                        awb_response.get("response"),
                                        dict,
                                    )
                                    else awb_response
                                )

                                awb_code = (
                                    awb_data.get("awb_code")
                                    or awb_data.get("awb")
                                    or awb_code
                                )

                                courier_name = (
                                    awb_data.get("courier_name")
                                    or awb_data.get("courier")
                                    or courier_name
                                )

                        except Exception as awb_error:
                            print(
                                "SHIPROCKET AWB ASSIGN ERROR:",
                                awb_error,
                            )

                    update_fields = {
                        "shiprocket_response": shiprocket,
                        "delivery_provider": "shiprocket",
                    }

                    if awb_response is not None:
                        update_fields["shiprocket_awb_response"] = (
                            awb_response
                        )

                    if shiprocket_order_id:
                        update_fields["shiprocket_order_id"] = (
                            shiprocket_order_id
                        )

                    if shipment_id:
                        update_fields["shipment_id"] = shipment_id

                    if awb_code:
                        update_fields["awb_code"] = str(awb_code)

                    if courier_name:
                        update_fields["courier_name"] = courier_name

                    await db.orders.update_one(
                        {
                            "_id": order_object_id,
                        },
                        {
                            "$set": update_fields
                        },
                    )

                    print(
                        "SHIPROCKET PREPAID SAVED:",
                        {
                            "order_id": shiprocket_order_id,
                            "shipment_id": shipment_id,
                            "awb_code": awb_code,
                        },
                    )

            except Exception as error:
                print(
                    "SHIPROCKET PREPAID ERROR:",
                    error,
                )

            # =================================================
            # GENERATE ONLINE PAYMENT INVOICE
            # =================================================

            pdfs = None

            try:
                pdfs = create_order_pdfs(
                    order
                )

                if pdfs:
                    await db.orders.update_one(
                        {
                            "_id":
                                order_object_id,
                        },
                        {
                            "$set": {
                                "invoices": pdfs,
                                "invoice": pdfs.get(
                                    "invoice"
                                ),
                            }
                        },
                    )

                    print(
                        "PREPAID INVOICE CREATED:",
                        order["order_number"],
                    )

            except Exception as error:
                print(
                    "PREPAID INVOICE ERROR:",
                    error,
                )

            # =================================================
            # CUSTOMER ONLINE PAYMENT EMAIL
            # Independent from admin alert
            # =================================================

            if pdfs:
                try:
                    send_order_email_with_pdfs(
                        user["email"],
                        get_user_name(user),
                        order["order_number"],
                        order["total_amount"],
                        order["items"],
                        order["shipping"].get(
                            "address",
                            "",
                        ),
                        "razorpay",
                        "paid",
                        pdfs,
                    )

                    print(
                        "CUSTOMER ORDER EMAIL SENT:",
                        order["order_number"],
                        user.get(
                            "email",
                            "",
                        ),
                    )

                except Exception as error:
                    print(
                        "CUSTOMER ORDER EMAIL ERROR:",
                        error,
                    )

            # =================================================
            # ADMIN ONLINE PAYMENT ALERT
            # Independent from customer email
            # =================================================

            try:
                print(
                    "ADMIN ORDER ALERT START:",
                    order["order_number"],
                )

                send_admin_order_alert(
                    order_number=(
                        order[
                            "order_number"
                        ]
                    ),

                    customer_name=(
                        get_user_name(
                            user
                        )
                    ),

                    customer_email=(
                        user.get(
                            "email",
                            "",
                        )
                    ),

                    customer_phone=(
                        order[
                            "shipping"
                        ].get(
                            "phone",
                            "",
                        )
                    ),

                    total_amount=float(
                        order[
                            "total_amount"
                        ]
                    ),

                    payment_method="razorpay",

                    payment_status="paid",

                    shipping=order[
                        "shipping"
                    ],

                    items=order[
                        "items"
                    ],
                )

                print(
                    "ADMIN ORDER ALERT FINISHED:",
                    order["order_number"],
                )

            except Exception as error:
                print(
                    "ADMIN ORDER ALERT CALL ERROR:",
                    error,
                )

        except HTTPException:
            raise

        except Exception as error:
            print(
                "RAZORPAY POST-PAYMENT ERROR:",
                error,
            )

    return {
        "verified": verified,
    }





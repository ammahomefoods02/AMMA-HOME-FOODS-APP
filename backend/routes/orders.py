from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone
from bson import ObjectId
import random

from models import OrderCreate, RazorpayVerify
from middleware.auth_middleware import get_current_user
from utils.razorpay_handler import create_order, verify_signature, get_client
from utils.sms_service import send_order_sms
from utils.invoice_generator import create_order_pdfs
from utils.email_service import send_order_email_with_pdfs
from utils.admin_order_alert import send_admin_order_alert
from utils.whatsapp_service import send_order_whatsapp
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
    """Convert MongoDB ObjectIds recursively for JSON responses."""

    def convert(value):
        if isinstance(value, ObjectId):
            return str(value)

        if isinstance(value, dict):
            return {key: convert(item) for key, item in value.items()}

        if isinstance(value, (list, tuple)):
            return [convert(item) for item in value]

        return value

    return convert(order)


def get_user_name(user: dict) -> str:
    return (
        user.get("name")
        or user.get("full_name")
        or user.get("email")
        or "Customer"
    )


def get_authoritative_variant(product: dict, weight: str) -> dict | None:
    """Resolve website catalogue prices and variant offer metadata server-side."""
    product = product or {}
    existing = {
        str(row.get("weight")): row
        for row in (product.get("variants") or [])
        if isinstance(row, dict) and row.get("weight")
    }

    source = product.get("prices") or []
    if isinstance(source, dict):
        source = [
            {"weight": key, "price": value}
            for key, value in source.items()
        ]

    if isinstance(source, list) and source:
        rows = []
        seen = set()
        for row in source:
            if not isinstance(row, dict):
                continue
            pack_weight = str(row.get("weight") or "").strip()
            if not pack_weight or pack_weight in seen:
                continue
            seen.add(pack_weight)
            old = existing.get(pack_weight, {})
            try:
                price = float(row.get("price", old.get("price", 0)) or 0)
                regular_price = float(old.get("regular_price", 0) or 0)
            except (TypeError, ValueError):
                continue
            rows.append({
                **old,
                "weight": pack_weight,
                "price": price,
                "regular_price": regular_price,
            })
    else:
        rows = list(product.get("variants") or [])

    selected = next(
        (
            row for row in rows
            if isinstance(row, dict)
            and str(row.get("weight", "")).strip() == str(weight).strip()
        ),
        None,
    )
    if not selected:
        return None

    try:
        base_price = max(0.0, float(selected.get("price", 0) or 0))
        reference_price = max(0.0, float(selected.get("regular_price", 0) or 0))
    except (TypeError, ValueError):
        return None

    if base_price <= 0:
        return None

    # The website only applies a reference-price discount when the product
    # offer is active. Its separate start/end scheduling helper is not present
    # in this Android project, so do not infer scheduled offer validity here.
    offer_is_active = bool(product.get("offer_active"))
    offer_applied = offer_is_active and reference_price > base_price
    effective_price = base_price
    if not offer_applied:
        reference_price = base_price

    return {
        "weight": str(weight).strip(),
        "price": round(effective_price, 2),
        "regular_price": round(reference_price, 2),
        "product_discount": round(max(reference_price - effective_price, 0), 2),
        "offer_applied": bool(offer_applied),
        "offer_label": str(product.get("offer_label") or "Festival Offer") if offer_applied else "",
    }


# ============================================================
# PLACE ORDER
# ============================================================

@router.post("")
async def place_order(
    body: OrderCreate,
    user: dict = Depends(get_current_user),
):
    try:
        # Resolve every item against MongoDB. Never trust the price sent by
        # the browser/app because the customer can modify request payloads.
        raw_user_id = str(user.get("sub") or "").strip()
        if not ObjectId.is_valid(raw_user_id):
            raise HTTPException(status_code=401, detail="Invalid customer account")
        account_id = ObjectId(raw_user_id)

        if not body.items:
            raise HTTPException(status_code=400, detail="Your cart is empty")

        authoritative_items = []
        subtotal = 0
        regular_subtotal = 0

        for item in body.items:
            if item.quantity <= 0:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid quantity for {item.product_id}",
                )

            product_lookup = [{"id": item.product_id}]
            if ObjectId.is_valid(item.product_id):
                product_lookup.append({"_id": ObjectId(item.product_id)})

            product = await db.products.find_one({
                "$or": product_lookup,
                "is_active": True,
            })

            if not product:
                raise HTTPException(
                    status_code=400,
                    detail=f"Product unavailable: {item.product_id}",
                )

            variant = get_authoritative_variant(
                product,
                item.weight,
            )

            if not variant:
                raise HTTPException(
                    status_code=400,
                    detail=f"Pack size unavailable: {item.product_id} ({item.weight})",
                )

            line_total = variant["price"] * item.quantity
            regular_line_total = variant["regular_price"] * item.quantity
            subtotal += line_total
            regular_subtotal += regular_line_total
            authoritative_items.append({
                "product_id": product["_id"],
                "name": str(product.get("name") or "Product"),
                "weight": variant["weight"],
                "price": variant["price"],
                "regular_price": variant["regular_price"],
                "product_discount": variant["product_discount"] * item.quantity,
                "offer_applied": variant["offer_applied"],
                "offer_label": variant["offer_label"],
                "quantity": item.quantity,
            })

        delivery_settings = await db.settings.find_one({"key": "delivery"}) or {
            "enabled": False,
            "charge": 0,
        }
        try:
            delivery_charge = (
                round(float(delivery_settings.get("charge") or 0), 2)
                if delivery_settings.get("enabled", False)
                else 0.0
            )
        except (TypeError, ValueError):
            delivery_charge = 0.0

        subtotal = round(subtotal, 2)
        regular_subtotal = round(regular_subtotal, 2)
        product_discount = round(max(regular_subtotal - subtotal, 0), 2)
        discount = 0.0
        total = round(max(0.0, subtotal - discount + delivery_charge), 2)

        order_no = order_number()

        payment_method = str(body.payment_method).strip().lower()
        if payment_method not in {"cod", "razorpay"}:
            raise HTTPException(status_code=400, detail="Invalid payment method")

        # Checkout must use an address owned by the authenticated MongoDB user.
        if not ObjectId.is_valid(body.address_id):
            raise HTTPException(status_code=400, detail="Invalid delivery address")
        saved_address = await db.addresses.find_one({
            "_id": ObjectId(body.address_id),
            "user_id": account_id,
        })
        if not saved_address:
            raise HTTPException(status_code=400, detail="Address not found")

        raw_phone = str(user.get("phone") or "").strip()
        phone_digits = "".join(character for character in raw_phone if character.isdigit())
        if len(phone_digits) == 12 and phone_digits.startswith("91"):
            phone_digits = phone_digits[-10:]
        if len(phone_digits) != 10 or phone_digits[0] not in "6789":
            raise HTTPException(
                status_code=400,
                detail="Your account must have a valid mobile number before checkout.",
            )

        customer_name = get_user_name(user)
        customer_phone = phone_digits
        address_text = str(saved_address.get("address") or "").strip()
        if not address_text:
            address_text = ", ".join(
                str(saved_address.get(key) or "").strip()
                for key in ("house", "street", "landmark")
                if str(saved_address.get(key) or "").strip()
            )
        if not address_text or not saved_address.get("city") or not saved_address.get("pincode"):
            raise HTTPException(status_code=400, detail="Saved delivery address is incomplete")

        shipping = {
            "label": saved_address.get("label") or "Home",
            "name": customer_name,
            "phone": customer_phone,
            "address": address_text,
            "city": str(saved_address.get("city") or "").strip(),
            "state": str(saved_address.get("state") or "Telangana").strip(),
            "pincode": str(saved_address.get("pincode") or "").strip(),
        }

        now = utc_now()
        doc = {
            "user_id": account_id,
            "email": str(user.get("email") or "").strip().lower(),
            "customer_name": customer_name,
            "name": customer_name,
            "phone": customer_phone,
            "order_number": order_no,
            "subtotal": subtotal,
            "regular_subtotal": regular_subtotal,
            "product_discount": product_discount,
            "delivery_charge": delivery_charge,
            "discount": discount,
            "coupon": None,
            "total": total,
            "total_amount": total,
            "items": authoritative_items,
            "shipping": shipping,
            "payment_method": payment_method,
            "payment_status": "payment_pending" if payment_method == "razorpay" else "pending",
            "status": "payment_pending" if payment_method == "razorpay" else "pending",
            "notes": body.notes or "",
            "payment_created_at": now if payment_method == "razorpay" else None,
            "payment_verified_at": None,
            "cod_collected_at": None,
            "status_history": [{
                "status": "payment_pending" if payment_method == "razorpay" else "pending",
                "timestamp": now,
                "note": "Order placed from mobile app",
            }],
            "created_at": now,
            "updated_at": now,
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
                        "status": "pending",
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
                        "pending",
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

            try:
                latest = await db.orders.find_one({"_id": order_id})
                if latest:
                    send_order_whatsapp(latest)
            except Exception as error:
                print("WHATSAPP COD ORDER ERROR:", error)

            try:
                send_order_sms(customer_phone, order_no, total)
            except Exception as error:
                print("SMS COD ORDER ERROR:", error)

        # ====================================================
        # CLEAR CART
        # ====================================================

        try:
            await db.cart.delete_many({
                "$or": [
                    {"user_id": account_id},
                    {"user_id": raw_user_id},
                ]
            })

        except Exception as error:
            print(
                "CART CLEAR ERROR:",
                error,
            )

        # ====================================================
        # RETURN ORDER
        # ====================================================

        return {
            "id": str(order_id),
            "order_number": order_no,
            "total": total,
            "amount": int(round(float(total) * 100)),
            "currency": "INR",
            "status": doc["status"],
            "razorpay_order_id": doc.get("razorpay_order_id"),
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
@router.get("/mine")
async def my_orders(
    user: dict = Depends(get_current_user),
):
    try:
        raw_user_id = str(user.get("sub") or "").strip()

        if not ObjectId.is_valid(raw_user_id):
            raise HTTPException(
                status_code=401,
                detail="Invalid customer account",
            )

        account_id = ObjectId(raw_user_id)
        orders = []

        async for order in (
            db.orders.find({
                "$or": [
                    {"user_id": account_id},
                    {"user_id": raw_user_id},
                ]
            }).sort("created_at", -1)
        ):
            payment_method = str(
                order.get("payment_method") or ""
            ).strip().lower()
            payment_status = str(
                order.get("payment_status") or ""
            ).strip().lower()
            status = str(
                order.get("status") or ""
            ).strip().lower()

            if status in ("cancelled", "payment_failed"):
                continue

            if payment_method == "razorpay" and payment_status != "paid":
                continue

            orders.append(serialize_order(order))

        return orders

    except HTTPException:
        raise
    except Exception as error:
        print("GET ORDERS ERROR:", error)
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
    if not ObjectId.is_valid(order_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid order ID",
        )

    raw_user_id = str(user.get("sub") or "").strip()

    if not ObjectId.is_valid(raw_user_id):
        raise HTTPException(
            status_code=401,
            detail="Invalid customer account",
        )

    try:
        order = await db.orders.find_one({
            "_id": ObjectId(order_id),
            "$or": [
                {"user_id": ObjectId(raw_user_id)},
                {"user_id": raw_user_id},
            ],
        })

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Order not found",
            )

        payment_method = str(
            order.get("payment_method") or ""
        ).strip().lower()
        payment_status = str(
            order.get("payment_status") or ""
        ).strip().lower()
        status = str(
            order.get("status") or ""
        ).strip().lower()

        if status in ("cancelled", "payment_failed"):
            raise HTTPException(
                status_code=404,
                detail="Order not found",
            )

        if payment_method == "razorpay" and payment_status != "paid":
            raise HTTPException(
                status_code=404,
                detail="Order not found",
            )

        return serialize_order(order)

    except HTTPException:
        raise
    except Exception as error:
        print("GET ORDER ERROR:", error)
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
    if not ObjectId.is_valid(body.order_id):
        raise HTTPException(status_code=400, detail="Invalid order ID")

    raw_user_id = str(user.get("sub") or "").strip()
    if not ObjectId.is_valid(raw_user_id):
        raise HTTPException(status_code=401, detail="Invalid customer account")

    order_object_id = ObjectId(body.order_id)
    account_id = ObjectId(raw_user_id)
    owner_filter = {
        "$or": [
            {"user_id": account_id},
            {"user_id": raw_user_id},
        ]
    }

    order = await db.orders.find_one({
        "_id": order_object_id,
        "$and": [owner_filter],
    })
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if str(order.get("payment_method") or "").lower() != "razorpay":
        raise HTTPException(status_code=400, detail="This order is not an online payment")

    stored_razorpay_order_id = str(order.get("razorpay_order_id") or "")
    if (
        not stored_razorpay_order_id
        or stored_razorpay_order_id != body.razorpay_order_id
    ):
        raise HTTPException(status_code=400, detail="Payment order does not match")

    # A repeated callback for the same captured payment is safe and idempotent.
    if (
        str(order.get("payment_status") or "").lower() == "paid"
        and str(order.get("razorpay_payment_id") or "") == body.razorpay_payment_id
    ):
        return {"verified": True, "already_verified": True}

    if str(order.get("payment_status") or "").lower() not in {
        "pending", "payment_pending"
    } or str(order.get("status") or "").lower() not in {
        "pending", "payment_pending"
    }:
        raise HTTPException(status_code=409, detail="Order is not awaiting payment")

    # Verify the HMAC signature before trusting the callback.
    try:
        signature_valid = verify_signature(
            body.razorpay_order_id,
            body.razorpay_payment_id,
            body.razorpay_signature,
        )
    except Exception as error:
        print("RAZORPAY SIGNATURE CHECK ERROR:", type(error).__name__)
        signature_valid = False

    if not signature_valid:
        raise HTTPException(status_code=400, detail="Payment signature is invalid")

    # Confirm the payment against Razorpay itself: order, amount, currency and
    # captured status must all match the server-created order.
    client = get_client()
    if not client:
        raise HTTPException(status_code=503, detail="Payment verification is unavailable")

    try:
        gateway_payment = client.payment.fetch(body.razorpay_payment_id)
    except Exception as error:
        print("RAZORPAY PAYMENT FETCH ERROR:", type(error).__name__)
        raise HTTPException(status_code=502, detail="Unable to confirm payment with Razorpay")

    expected_amount = int(round(float(order.get("total", order.get("total_amount", 0))) * 100))
    if str(gateway_payment.get("order_id") or "") != stored_razorpay_order_id:
        raise HTTPException(status_code=400, detail="Payment belongs to a different order")
    if int(gateway_payment.get("amount") or 0) != expected_amount:
        raise HTTPException(status_code=400, detail="Payment amount does not match the order")
    if str(gateway_payment.get("currency") or "").upper() != "INR":
        raise HTTPException(status_code=400, detail="Payment currency does not match")
    if str(gateway_payment.get("status") or "").lower() != "captured":
        raise HTTPException(status_code=409, detail="Payment has not been captured")

    now = utc_now()
    update_result = await db.orders.update_one(
        {
            "_id": order_object_id,
            "$and": [
                owner_filter,
                {"razorpay_order_id": stored_razorpay_order_id},
                {"payment_status": {"$in": ["pending", "payment_pending"]}},
                {"status": {"$in": ["pending", "payment_pending"]}},
            ],
        },
        {
            "$set": {
                "razorpay_payment_id": body.razorpay_payment_id,
                "payment_id": body.razorpay_payment_id,
                "payment_status": "paid",
                "status": "confirmed",
                "payment_verified_at": now,
                "updated_at": now,
            },
            "$push": {
                "status_history": {
                    "status": "confirmed",
                    "timestamp": now,
                    "note": "Razorpay payment verified",
                }
            },
        },
    )

    if update_result.modified_count == 0:
        latest = await db.orders.find_one({
            "_id": order_object_id,
            "$and": [owner_filter],
        })
        if (
            latest
            and str(latest.get("payment_status") or "").lower() == "paid"
            and str(latest.get("razorpay_payment_id") or "") == body.razorpay_payment_id
        ):
            return {"verified": True, "already_verified": True}
        raise HTTPException(status_code=409, detail="Order payment state changed; refresh your orders")

    order = await db.orders.find_one({
        "_id": order_object_id,
        "$and": [owner_filter],
    })
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    verified = True

    # ========================================================
    # SUCCESSFUL PAYMENT
    # ========================================================

    if verified:
        try:
            order = await db.orders.find_one({
                "_id": order_object_id,
                "$and": [owner_filter],
            })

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

            try:
                latest = await db.orders.find_one({"_id": order_object_id})
                if latest:
                    send_order_whatsapp(latest)
            except Exception as error:
                print("WHATSAPP RAZORPAY ORDER ERROR:", error)

            try:
                send_order_sms(order["shipping"].get("phone", ""), order["order_number"], int(order.get("total_amount", 0)))
            except Exception as error:
                print("SMS RAZORPAY ORDER ERROR:", error)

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

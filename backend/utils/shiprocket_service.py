import requests
from datetime import datetime, timezone
from config import settings

_token_cache = {"token": None, "expires_at": 0.0}


def get_shiprocket_token():
    now = datetime.now(timezone.utc).timestamp()
    if _token_cache["token"] and now < _token_cache["expires_at"]:
        return _token_cache["token"]
    if not settings.SHIPROCKET_EMAIL or not settings.SHIPROCKET_PASSWORD:
        return None
    try:
        response = requests.post(
            "https://apiv2.shiprocket.in/v1/external/auth/login",
            json={"email": settings.SHIPROCKET_EMAIL, "password": settings.SHIPROCKET_PASSWORD},
            timeout=25,
        )
        response.raise_for_status()
        token = response.json().get("token")
        if token:
            _token_cache.update({"token": token, "expires_at": now + 22 * 3600})
        return token
    except Exception as exc:
        print("[shiprocket] auth error:", exc)
        return None


def create_shiprocket_order(order: dict):
    token = get_shiprocket_token()
    if not token:
        return None
    shipping = order.get("shipping") or {}
    items = order.get("items") or []
    if not items:
        return None
    payload = {
        "order_id": str(order.get("order_number") or order.get("order_id") or order.get("_id")),
        "order_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "pickup_location": settings.SHIPROCKET_PICKUP_LOCATION,
        "billing_customer_name": shipping.get("name") or order.get("name") or "Customer",
        "billing_last_name": "",
        "billing_address": shipping.get("address") or order.get("address") or "",
        "billing_city": shipping.get("city") or order.get("city") or "Hyderabad",
        "billing_pincode": shipping.get("pincode") or order.get("pincode") or "500001",
        "billing_state": shipping.get("state") or "Telangana",
        "billing_country": "India",
        "billing_email": order.get("email") or "",
        "billing_phone": shipping.get("phone") or order.get("phone") or "",
        "shipping_is_billing": True,
        "order_items": [
            {
                "name": i.get("name") or i.get("product_id") or "Item",
                "sku": str(i.get("product_id") or i.get("name") or "ITEM").replace(" ", "-")[:50],
                "units": int(i.get("quantity") or i.get("qty") or 1),
                "selling_price": float(i.get("price") or 0),
            }
            for i in items
        ],
        "payment_method": "COD" if str(order.get("payment_method") or order.get("payment")).lower() == "cod" else "Prepaid",
        "sub_total": float(order.get("total_amount") or order.get("total") or 0),
        "length": float(order.get("package_length_cm") or 10),
        "breadth": float(order.get("package_width_cm") or 10),
        "height": float(order.get("package_height_cm") or 10),
        "weight": float(order.get("package_weight_kg") or 0.5),
    }
    try:
        response = requests.post(
            "https://apiv2.shiprocket.in/v1/external/orders/create/adhoc",
            json=payload,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            timeout=30,
        )
        response.raise_for_status()
        return response.json()
    except Exception as exc:
        print("[shiprocket] create error:", getattr(response, "text", ""), exc)
        return None


def assign_shiprocket_awb(shipment_id):
    token = get_shiprocket_token()
    if not token or not shipment_id:
        return None
    try:
        response = requests.post(
            "https://apiv2.shiprocket.in/v1/external/courier/assign/awb",
            json={"shipment_id": int(shipment_id)},
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            timeout=30,
        )
        data = response.json() if response.text else {}
        if not response.ok:
            return {"success": False, "status_code": response.status_code, "response": data}
        return data
    except Exception as exc:
        print("[shiprocket] AWB error:", exc)
        return {"success": False, "error": str(exc)}


def track_shiprocket_awb(awb_code):
    token = get_shiprocket_token()
    if not token:
        return {"success": False, "error": "Shiprocket authentication failed"}
    try:
        response = requests.get(
            f"https://apiv2.shiprocket.in/v1/external/courier/track/awb/{awb_code}",
            headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
            timeout=30,
        )
        data = response.json() if response.text else {}
        if not response.ok:
            return {"success": False, "status_code": response.status_code, "response": data}
        return {"success": True, "data": data}
    except Exception as exc:
        return {"success": False, "error": str(exc)}

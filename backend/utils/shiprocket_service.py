import requests
from config import settings
from datetime import datetime

token_cache = {
    "token": None
}

def get_shiprocket_token():

    if token_cache["token"]:
        return token_cache["token"]

    url = "https://apiv2.shiprocket.in/v1/external/auth/login"

    payload = {
        "email": settings.SHIPROCKET_EMAIL,
        "password": settings.SHIPROCKET_PASSWORD
    }

    res = requests.post(url, json=payload)

    data = res.json()

    token = data.get("token")

    token_cache["token"] = token

    return token


def create_shiprocket_order(order):

    token = get_shiprocket_token()

    if not token:
        return None

    items = []

    for i in order["items"]:

        qty = i.get("quantity", 1)

        price = i.get("price", 1)

        items.append({
            "name": i.get("product_id", "Item"),
            "sku": i.get("product_id", "ITEM"),
            "units": qty,
            "selling_price": price
        })

    payload = {

        "order_id": order["order_number"],

        "order_date": datetime.utcnow().strftime("%Y-%m-%d"),

        "pickup_location": settings.SHIPROCKET_PICKUP_LOCATION,

        "billing_customer_name": order["shipping"]["name"],

        "billing_last_name": "",

        "billing_address": order["shipping"]["address"],

        "billing_city": order["shipping"]["city"],

        "billing_pincode": order["shipping"]["pincode"],

        "billing_state": "Telangana",

        "billing_country": "India",

        "billing_email": "customer@email.com",

        "billing_phone": order["shipping"]["phone"],

        "shipping_is_billing": True,

        "order_items": items,

        "payment_method":
            "COD"
            if order["payment_method"] == "cod"
            else "Prepaid",

        "sub_total": order["total_amount"],

        "length": 10,
        "breadth": 10,
        "height": 10,
        "weight": 0.5
    }

    headers = {
        "Authorization": f"Bearer {token}"
    }

    res = requests.post(
        "https://apiv2.shiprocket.in/v1/external/orders/create/adhoc",
        json=payload,
        headers=headers
    )

    print("SHIPROCKET:", res.text)

    return res.json()
def assign_shiprocket_awb(shipment_id):
    token = get_shiprocket_token()

    if not token:
        return None

    if not shipment_id:
        return None

    url = (
        "https://apiv2.shiprocket.in/"
        "v1/external/courier/assign/awb"
    )

    payload = {
        "shipment_id": int(shipment_id)
    }

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    try:
        response = requests.post(
            url,
            json=payload,
            headers=headers,
            timeout=30,
        )

        print(
            "SHIPROCKET AWB STATUS:",
            response.status_code,
        )

        print(
            "SHIPROCKET AWB RESPONSE:",
            response.text,
        )

        if response.status_code not in (
            200,
            201,
            202,
        ):
            return {
                "success": False,
                "status_code": response.status_code,
                "response": response.text,
            }

        return (
            response.json()
            if response.text
            else {}
        )

    except Exception as error:
        print(
            "SHIPROCKET AWB ERROR:",
            error,
        )

        return {
            "success": False,
            "error": str(error),
        }

def track_shiprocket_awb(awb_code):
    token = get_shiprocket_token()

    if not token:
        return {
            "success": False,
            "error": "Shiprocket authentication failed",
        }

    awb_code = str(awb_code or "").strip()

    if not awb_code:
        return {
            "success": False,
            "error": "AWB number is required",
        }

    url = (
        "https://apiv2.shiprocket.in/"
        f"v1/external/courier/track/awb/{awb_code}"
    )

    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
    }

    try:
        response = requests.get(
            url,
            headers=headers,
            timeout=30,
        )

        print(
            "SHIPROCKET TRACK STATUS:",
            response.status_code,
        )

        if response.status_code != 200:
            return {
                "success": False,
                "status_code": response.status_code,
                "response": response.text,
            }

        data = (
            response.json()
            if response.text
            else {}
        )

        return {
            "success": True,
            "data": data,
        }

    except Exception as error:
        print(
            "SHIPROCKET TRACK ERROR:",
            error,
        )

        return {
            "success": False,
            "error": str(error),
        }

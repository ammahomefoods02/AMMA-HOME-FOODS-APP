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
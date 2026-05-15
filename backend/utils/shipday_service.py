import requests
from config import settings

PICKUP_ADDRESS = """
H.No: 1-36/1/11/RRNC/2
MS PLAZA Opposite HDFC Bank
Ameenpur Main Road
Rajender Reddy Nagar Colony
Chanda Nagar, Ameenpur
Telangana - 500001
"""

def create_shipday_order(order: dict):

    shipping = order.get("shipping", {})

    payload = {
        "orderNumber": order.get("order_number"),

        "customerName":
            shipping.get("name") or "Customer",

        "customerAddress":
            shipping.get("address"),

        "customerPhoneNumber":
            "+91" + str(shipping.get("phone", "")).replace("+91", ""),

        "restaurantName":
            "AMMA HOME FOODS",

        "restaurantAddress":
            PICKUP_ADDRESS,

        "restaurantPhoneNumber":
            "+916300787801",

        "orderItem":
            ", ".join([
                f"{i.get('name') or i.get('product_id')} x{i.get('quantity', 1)}"
                for i in order.get("items", [])
            ]),

        "totalOrderCost":
            order.get("total_amount", 0),
    }

    headers = {
        "Authorization": f"Bearer {settings.SHIPDAY_API_KEY}",
        "Content-Type": "application/json",
        "Accept": "application/json",

    }

    response = requests.post(
        "https://api.shipday.com/orders",
        json=payload,
        headers=headers,
        timeout=20
    )

    print("SHIPDAY STATUS:", response.status_code)
    print("SHIPDAY RESPONSE:", response.text)

    return response.json()
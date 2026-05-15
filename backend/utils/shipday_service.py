import requests
from datetime import datetime, timedelta
from config import settings

PICKUP_ADDRESS = (
    "H.No: 1-36/1/11/RRNC/2, MS PLAZA Opposite HDFC Bank, "
    "Ameenpur Main Road, Rajender Reddy Nagar Colony, "
    "Chanda Nagar, Ameenpur, Telangana - 500050"
)

def clean_phone(phone):
    phone = str(phone or "").replace("+91", "").replace(" ", "").replace("-", "")
    return "+91" + phone[-10:] if len(phone) >= 10 else phone

def create_shipday_order(order: dict):
    shipping = order.get("shipping", {}) or {}
    items = order.get("items", []) or []

    pickup_time = (datetime.utcnow() + timedelta(minutes=30)).isoformat()
    delivery_time = (datetime.utcnow() + timedelta(hours=2)).isoformat()

    payload = {
        "orderNumber": str(order.get("order_number") or order.get("_id")),
        "customerName": shipping.get("name") or shipping.get("full_name") or "Customer",
        "customerAddress": shipping.get("address") or "",
        "customerPhoneNumber": clean_phone(shipping.get("phone")),
        "customerEmail": order.get("email") or "",

        "restaurantName": "AMMA HOME FOODS",
        "restaurantAddress": PICKUP_ADDRESS,
        "restaurantPhoneNumber": "+916300787801",

        "orderItem": ", ".join(
            f"{i.get('name') or i.get('product_id') or 'Item'} x{i.get('quantity', 1)}"
            for i in items
        ) or "Food Items",

        "totalOrderCost": float(order.get("total_amount") or 0),
        "paymentMethod": "cash" if order.get("payment_method") == "cod" else "card",

        "expectedPickupTime": pickup_time,
        "expectedDeliveryDate": delivery_time,
    }

    headers = {
        "Authorization": f"Basic {settings.SHIPDAY_API_KEY}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    print("SHIPDAY PAYLOAD:", payload)

    try:
        response = requests.post(
            "https://api.shipday.com/orders",
            json=payload,
            headers=headers,
            timeout=20,
        )

        print("SHIPDAY STATUS:", response.status_code)
        print("SHIPDAY RESPONSE:", response.text)

        if response.status_code not in [200, 201]:
            return {
                "success": False,
                "status_code": response.status_code,
                "response": response.text,
            }

        return response.json() if response.text else {"success": True}

    except Exception as e:
        print("SHIPDAY REQUEST ERROR:", e)
        return {
            "success": False,
            "error": str(e),
        }
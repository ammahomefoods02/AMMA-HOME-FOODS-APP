from shipday import Shipday
from config import settings

client = Shipday(
    api_key=settings.SHIPDAY_API_KEY,
    timeout=10000
)

PICKUP_ADDRESS = """
H.No: 1-36/1/11/RRNC/2
MS PLAZA Opposite HDFC Bank
Ameenpur Main Road
Rajender Reddy Nagar Colony
Chanda Nagar, Ameenpur
Telangana - 500050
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

    response = client.order_service.insert_order(payload)
    
    print("SHIPDAY RESPONSE:", response)

    return response
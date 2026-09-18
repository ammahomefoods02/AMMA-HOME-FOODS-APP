from typing import List, Optional, Literal
from pydantic import BaseModel, EmailStr, Field


class ProductVariant(BaseModel):
    weight: str = Field(min_length=1, max_length=40)
    price: int = Field(gt=0)


class UserSignup(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    password: str = Field(min_length=6, max_length=72)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    is_admin: bool = False
    role: str = "customer"


class Product(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=160)
    subtitle: Optional[str] = ""
    description: Optional[str] = ""
    image: str
    category: Literal["pickles", "pindi-vantalu"]
    tags: List[str] = []
    variants: List[ProductVariant]
    isVeg: bool = True
    rating: float = 5.0
    reviews: int = 0
    is_active: bool = True


class CartItem(BaseModel):
    product_id: str
    weight: str
    price: int = Field(gt=0)
    quantity: int = Field(default=1, ge=1, le=50)


class ShippingDetails(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    address: str = Field(min_length=5, max_length=300)
    city: str = Field(min_length=2, max_length=80)
    state: str = "Telangana"
    pincode: str = Field(pattern=r"^\d{6}$")
    landmark: str = ""
    lat: Optional[float] = None
    lng: Optional[float] = None


class OrderCreate(BaseModel):
    items: List[CartItem] = Field(min_length=1)
    shipping: ShippingDetails
    payment_method: Literal["cod", "razorpay"] = "cod"
    notes: Optional[str] = Field(default=None, max_length=500)


class OrderStatusUpdate(BaseModel):
    status: Literal[
        "pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"
    ]


class ContactForm(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: Optional[str] = None
    message: str = Field(min_length=5, max_length=1000)


class RazorpayVerify(BaseModel):
    order_id: str
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class DeliveryBoyCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    vehicle: str = Field(default="", max_length=100)
    is_active: bool = True


class DeliveryAssignment(BaseModel):
    delivery_boy_id: Optional[str] = None
    delivery_boy_name: str = ""
    delivery_boy_phone: str = ""
    delivery_vehicle: str = ""
    pickup_time: str = ""
    delivery_eta: str = ""
    delivery_notes: str = ""


class AdminNotification(BaseModel):
    channel: Literal["email", "whatsapp", "sms"]
    message: Optional[str] = None

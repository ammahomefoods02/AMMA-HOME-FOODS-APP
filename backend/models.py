from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Literal
from datetime import datetime

class ProductVariant(BaseModel):
    weight: str
    price: int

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

class Product(BaseModel):
    id: str
    name: str
    subtitle: Optional[str] = ""
    description: Optional[str] = ""
    image: str

    category: Literal[
        "pickles",
        "pindi-vantalu"
    ]

    tags: List[str] = []

    variants: List[ProductVariant]

    isVeg: bool = True
    rating: float = 5.0
    reviews: int = 0
    is_active: bool = True

class CartItem(BaseModel):
    product_id: str
    weight: str
    price: int
    quantity: int = Field(default=1, ge=1)

class ShippingDetails(BaseModel):
    name: str
    phone: str
    address: str
    city: str
    pincode: str = Field(pattern=r"^\d{6}$")
    state: str = "Telangana"
    label: str = "Home"

class OrderCreate(BaseModel):
    items: List[CartItem]
    shipping: ShippingDetails
    payment_method: Literal["cod", "razorpay"] = "cod"
    notes: Optional[str] = None
    coupon_code: Optional[str] = None

class OrderStatusUpdate(BaseModel):
    status: Literal["pending", "confirmed", "processing", "packed", "ready_to_ship", "shipped", "out_for_delivery", "delivered", "cancelled", "payment_failed", "returned", "assigned", "picked_up"]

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

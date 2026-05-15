from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import auth, products, cart, orders, admin, contact, shipday_webhook,
from config import settings
from pymongo import MongoClient
from routes import auth, products, cart, orders, admin, contact, addresses
# from routes import shiprocket_webhook

client = MongoClient(settings.MONGODB_URL)
db = client[settings.DATABASE_NAME]

app = FastAPI(title="Amma Home Pickles API", version="1.0.0")
try:
    client.server_info()  # uses already created client
    print("✅ MongoDB Connected Successfully")
except Exception as e:
    print("❌ MongoDB Connection Failed:", e)
    
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "https://ammahomepickles.in",
    "https://www.ammahomepickles.in",
    "http://localhost:8080",
    "http://localhost:8081",
    "http://192.168.0.100:8080",
    "http://192.168.0.100:8081",
    "https://localhost",
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(admin.router)
app.include_router(contact.router)
app.include_router(addresses.router)
# app.include_router(shiprocket_webhook.router)
app.include_router(shipday_webhook.router)
@app.get("/")
async def root():
    return {"name": "Amma Home Pickles API", "status": "ok", "env": settings.ENV}

@app.get("/health")
async def health():
    return {"ok": True}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)

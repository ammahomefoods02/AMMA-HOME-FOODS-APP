from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo import MongoClient
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from config import settings
from limiter import limiter
from routes import auth, products, cart, orders, admin, contact, addresses, shiprocket_webhook
from routes.instagram_webhook import router as instagram_router
from routes.razorpay_webhook import router as razorpay_router

client = MongoClient(settings.MONGODB_URL, serverSelectionTimeoutMS=8000)
db = client[settings.DATABASE_NAME]

app = FastAPI(title="Amma Home Foods App API", version="2.0.0", docs_url=None, redoc_url=None, openapi_url=None)
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)

origins = [
    settings.FRONTEND_URL,
    "https://app.ammahomepickles.in",
    "https://ammahomepickles.in",
    "https://www.ammahomepickles.in",
]

origins = list(dict.fromkeys(o for o in origins if o))
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-API-Key", "X-Hub-Signature-256"],
)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request, exc):
    return JSONResponse(status_code=429, content={"detail": "Too many requests. Please try again later."})


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(self)"
    response.headers["Cache-Control"] = "no-store" if request.url.path.startswith(("/auth", "/orders", "/admin")) else response.headers.get("Cache-Control", "public, max-age=60")
    return response


@app.on_event("startup")
async def startup():
    try:
        client.server_info()
        print(f"MongoDB connected: {settings.DATABASE_NAME}")
    except Exception as exc:
        print("MongoDB connection failed:", exc)


app.include_router(auth.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(admin.router)
app.include_router(contact.router)
app.include_router(addresses.router)
app.include_router(shiprocket_webhook.router)
app.include_router(instagram_router)
app.include_router(razorpay_router)


@app.get("/")
async def root():
    return {"name": "Amma Home Foods App API", "status": "ok", "env": settings.ENV}


@app.get("/health")
async def health():
    try:
        client.admin.command("ping")
        return {"ok": True, "database": "ok", "env": settings.ENV}
    except Exception:
        return JSONResponse(status_code=503, content={"ok": False, "database": "unavailable", "env": settings.ENV})

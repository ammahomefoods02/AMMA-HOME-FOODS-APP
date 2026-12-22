from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import auth, products, cart, orders, admin, contact, addresses
from routes import shiprocket_webhook, home_content
from config import settings
from pymongo import MongoClient
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from fastapi.responses import JSONResponse
from limiter import limiter

client = MongoClient(settings.MONGODB_URL)
db = client[settings.DATABASE_NAME]

app = FastAPI(
    title="Amma Home Foods App API",
    version="2.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)

allowed_origins = [
    "https://app.ammahomepickles.in",
    "https://ammahomepickles.in",
    "https://www.ammahomepickles.in",
    "https://ammahomepickles-website.pages.dev",
    "https://feat-shared-website-data-compatibility-amma-home-foods-app.silvansanni.workers.dev",
    "http://localhost:5173",
    "http://localhost:8080",
    "http://localhost:8100",
    "capacitor://localhost",
]
if settings.FRONTEND_URL and settings.FRONTEND_URL not in allowed_origins:
    allowed_origins.append(settings.FRONTEND_URL.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request, exc):
    return JSONResponse(status_code=429, content={"detail": "Too many requests. Please try again later."})

try:
    client.server_info()
    print("MongoDB Connected Successfully")
except Exception as exc:
    print("MongoDB Connection Failed:", exc)

@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    # Disable the obsolete XSS auditor; modern browsers use CSP instead.
    response.headers["X-XSS-Protection"] = "0"
    if settings.BACKEND_URL.startswith("https://"):
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    if request.url.path.startswith("/auth/"):
        response.headers["Cache-Control"] = "no-store"
    return response

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(admin.router)
app.include_router(contact.router)
app.include_router(addresses.router)
app.include_router(shiprocket_webhook.router)
app.include_router(home_content.router)

@app.get("/")
async def root():
    return {"name": "Amma Home Foods App API", "status": "ok", "env": settings.ENV}

@app.get("/delivery-settings")
async def public_delivery_settings():
    data = await db.settings.find_one({"key": "delivery"})
    return {"enabled": bool(data.get("enabled")) if data else False, "charge": float(data.get("charge", 0)) if data else 0}

@app.get("/health")
async def health():
    try:
        client.server_info()
        return {"ok": True, "database": "ok", "env": settings.ENV}
    except Exception:
        return JSONResponse(status_code=503, content={"ok": False, "database": "error", "env": settings.ENV})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)

from fastapi import APIRouter, HTTPException, Request
from utils.instagram_service import send_instagram_dm, verify_signature
from config import settings

router = APIRouter(prefix="/instagram-webhook", tags=["instagram"])


@router.get("")
async def verify_webhook(request: Request):
    params = request.query_params
    mode = params.get("hub.mode")
    token = params.get("hub.verify_token")
    challenge = params.get("hub.challenge")
    if mode == "subscribe" and settings.INSTAGRAM_VERIFY_TOKEN and token == settings.INSTAGRAM_VERIFY_TOKEN:
        return int(challenge) if challenge and challenge.isdigit() else challenge or ""
    raise HTTPException(403, "Instagram webhook verification failed")


@router.post("")
async def receive_webhook(request: Request):
    raw = await request.body()
    signature = request.headers.get("x-hub-signature-256")
    if not verify_signature(raw, signature):
        raise HTTPException(403, "Invalid Instagram signature")
    try:
        body = await request.json()
    except Exception:
        return {"ok": True}
    if body.get("object") not in {"instagram", "page"}:
        return {"ok": True}
    for entry in body.get("entry", []):
        for change in entry.get("changes", []) or []:
            value = change.get("value") or {}
            if change.get("field") == "comments":
                text = value.get("text") or ""
                sender = value.get("from") or {}
                user_id = sender.get("id")
                username = sender.get("username") or "Customer"
                if user_id and any(k in text.lower() for k in ("price", "menu", "order", "pickle")):
                    send_instagram_dm(user_id, username, text)
        for event in entry.get("messaging", []) or []:
            if event.get("message_edit"):
                continue
            sender = event.get("sender") or {}
            message = event.get("message") or {}
            user_id = sender.get("id")
            text = message.get("text") or ""
            if user_id and text and any(k in text.lower() for k in ("price", "menu", "order", "pickle")):
                send_instagram_dm(user_id, "Customer", text)
    return {"ok": True}

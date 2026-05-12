"""Jekapicts Photobooth Backend - FastAPI server dengan Supabase."""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import io
import uuid
import base64
import logging
import secrets
import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Any

import bcrypt
import jwt
import qrcode
import requests
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Query, Header, UploadFile, File, Form
from fastapi.responses import StreamingResponse, JSONResponse
from starlette.middleware.cors import CORSMiddleware
from supabase import create_async_client, AsyncClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict


# ----------------- Config -----------------
SUPABASE_URL = os.environ['SUPABASE_URL']
SUPABASE_KEY = os.environ['SUPABASE_KEY']
JWT_SECRET = os.environ.get('JWT_SECRET', 'change-me')
JWT_ALGORITHM = "HS256"
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@jekapicts.io')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'admin123')
APP_NAME = os.environ.get('APP_NAME', 'jekapicts')

# Local storage — simpan file di folder 'uploads/' di samping server.py
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

# Supabase client (diinisialisasi di startup)
supabase: AsyncClient = None

app = FastAPI(title="Jekapicts Photobooth API")
api_router = APIRouter(prefix="/api")


# ----------------- Storage helpers (LOCAL DISK) -----------------

def put_object(path: str, data: bytes, content_type: str) -> dict:
    """Simpan file ke disk lokal."""
    file_path = UPLOAD_DIR / path.replace("/", os.sep)
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_bytes(data)
    logger.info(f"Saved file: {file_path}")
    return {"path": path}


def get_object(path: str):
    """Baca file dari disk lokal."""
    file_path = UPLOAD_DIR / path.replace("/", os.sep)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    ext = file_path.suffix.lower().lstrip(".")
    mime_map = {
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "gif": "image/gif",
    }
    content_type = mime_map.get(ext, "application/octet-stream")
    return file_path.read_bytes(), content_type


# ----------------- Auth helpers -----------------
def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        result = await supabase.table("users").select(
            "id, email, name, role, created_at"
        ).eq("id", payload["sub"]).execute()
        if not result.data:
            raise HTTPException(status_code=401, detail="User not found")
        return result.data[0]
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ----------------- Models -----------------
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str


class TemplateModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: Optional[str] = ""
    layout: str = "strip-4"
    bg_color: str = "#ffffff"
    bg_image: Optional[str] = None
    overlay_image: Optional[str] = None
    text_top: Optional[str] = ""
    text_bottom: Optional[str] = ""
    font_family: str = "Outfit"
    text_color: str = "#0a0a0a"
    accent_color: str = "#7c3aed"
    stickers: List[dict] = []
    is_preset: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class TemplateCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    layout: str = "strip-4"
    bg_color: str = "#ffffff"
    bg_image: Optional[str] = None
    overlay_image: Optional[str] = None
    text_top: Optional[str] = ""
    text_bottom: Optional[str] = ""
    font_family: str = "Outfit"
    text_color: str = "#0a0a0a"
    accent_color: str = "#7c3aed"
    stickers: List[dict] = []


class EventModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    session_code: str
    description: Optional[str] = ""
    date: Optional[str] = None
    template_id: Optional[str] = None
    photo_count: int = 0
    is_active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class EventCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    date: Optional[str] = None
    template_id: Optional[str] = None


class PhotoCreate(BaseModel):
    image_data: str
    layout: str = "strip-4"
    event_id: Optional[str] = None
    template_id: Optional[str] = None
    media_type: str = "image"
    extension: str = "png"


class PhotoModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    storage_path: str
    layout: str
    event_id: Optional[str] = None
    template_id: Optional[str] = None
    media_type: str = "image"
    extension: str = "png"
    share_token: str
    expires_at: str
    download_count: int = 0
    print_count: int = 0
    size: int = 0
    is_deleted: bool = False
    created_at: str


# ----------------- Startup -----------------
@app.on_event("startup")
async def on_startup():
    global supabase
    supabase = await create_async_client(SUPABASE_URL, SUPABASE_KEY)
    logger.info("Supabase client initialized")
    logger.info(f"Local storage dir: {UPLOAD_DIR}")

    # --- Seed admin user ---
    existing_res = await supabase.table("users").select("id, email, password_hash").eq(
        "email", ADMIN_EMAIL
    ).execute()
    existing_user = existing_res.data[0] if existing_res.data else None

    if not existing_user:
        await supabase.table("users").insert({
            "id": str(uuid.uuid4()),
            "email": ADMIN_EMAIL,
            "password_hash": hash_password(ADMIN_PASSWORD),
            "name": "Jekapicts Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }).execute()
        logger.info(f"Admin seeded: {ADMIN_EMAIL}")
    elif not verify_password(ADMIN_PASSWORD, existing_user["password_hash"]):
        await supabase.table("users").update(
            {"password_hash": hash_password(ADMIN_PASSWORD)}
        ).eq("email", ADMIN_EMAIL).execute()
        logger.info("Admin password resynced")

    # --- Seed preset templates ---
    templates_count = await supabase.table("templates").select("id").execute()
    if not templates_count.data:
        presets = [
            {
                "id": str(uuid.uuid4()),
                "name": "Classic Strip",
                "description": "Timeless monochrome 4-photo strip",
                "layout": "strip-4",
                "bg_color": "#0a0a0a",
                "text_top": "Jekapicts Photobooth",
                "text_bottom": datetime.now(timezone.utc).strftime("%B %Y"),
                "font_family": "Outfit",
                "text_color": "#fafafa",
                "accent_color": "#a78bfa",
                "stickers": [],
                "is_preset": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Cream Aesthetic",
                "description": "Warm cream tones with serif accent",
                "layout": "strip-4",
                "bg_color": "#f5efe6",
                "text_top": "Wedding Day",
                "text_bottom": "Forever & Always",
                "font_family": "Playfair Display",
                "text_color": "#3f2d20",
                "accent_color": "#b08968",
                "stickers": [],
                "is_preset": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Neon Night",
                "description": "Electric purple & blue gradient",
                "layout": "strip-4",
                "bg_color": "#0a0118",
                "text_top": "Tonight We Glow",
                "text_bottom": "#Jekapicts",
                "font_family": "Outfit",
                "text_color": "#fafafa",
                "accent_color": "#7c3aed",
                "stickers": [],
                "is_preset": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Grid Quad",
                "description": "2x2 polaroid grid",
                "layout": "grid-4",
                "bg_color": "#ffffff",
                "text_top": "Memories",
                "text_bottom": datetime.now(timezone.utc).strftime("%d.%m.%Y"),
                "font_family": "Outfit",
                "text_color": "#0a0a0a",
                "accent_color": "#3b82f6",
                "stickers": [],
                "is_preset": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Single Square",
                "description": "Single instagram-square shot",
                "layout": "square-1",
                "bg_color": "#fafafa",
                "text_top": "Hello Beautiful",
                "text_bottom": "",
                "font_family": "Outfit",
                "text_color": "#111111",
                "accent_color": "#ec4899",
                "stickers": [],
                "is_preset": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ]
        await supabase.table("templates").insert(presets).execute()
        logger.info(f"Seeded {len(presets)} preset templates")

    # --- Seed default event ---
    events_count = await supabase.table("events").select("id").execute()
    if not events_count.data:
        await supabase.table("events").insert({
            "id": str(uuid.uuid4()),
            "name": "Open Booth",
            "session_code": "JEKAPICTS",
            "description": "Default public photobooth session",
            "date": datetime.now(timezone.utc).isoformat(),
            "template_id": None,
            "photo_count": 0,
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }).execute()

    try:
        Path("/app/memory").mkdir(parents=True, exist_ok=True)
        Path("/app/memory/test_credentials.md").write_text(
            f"# Jekapicts Test Credentials\n\n"
            f"## Admin\n- email: `{ADMIN_EMAIL}`\n- password: `{ADMIN_PASSWORD}`\n- role: admin\n\n"
            f"## Default Event\n- session_code: `Jekapicts`\n\n"
            f"## Auth Endpoints\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n"
        )
    except Exception as e:
        logger.warning(f"test_credentials.md: {e}")


# ----------------- Auth routes -----------------
@api_router.post("/auth/login")
async def login(payload: LoginRequest, response: Response):
    email = payload.email.lower()
    result = await supabase.table("users").select("*").eq("email", email).execute()
    user = result.data[0] if result.data else None
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    response.set_cookie(
        key="access_token", value=token, httponly=True, secure=False,
        samesite="lax", max_age=12 * 3600, path="/",
    )
    return {
        "user": {"id": user["id"], "email": user["email"], "name": user["name"], "role": user["role"]},
        "token": token,
    }


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut(id=user["id"], email=user["email"], name=user["name"], role=user["role"])


# ----------------- Helpers -----------------
def decode_base64_image(data_str: str) -> bytes:
    if "," in data_str and data_str.startswith("data:"):
        data_str = data_str.split(",", 1)[1]
    return base64.b64decode(data_str)


def mime_for_ext(ext: str) -> str:
    ext = ext.lower().strip(".")
    return {
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "gif": "image/gif",
        "webm": "video/webm",
        "mp4": "video/mp4",
    }.get(ext, "application/octet-stream")


# ----------------- Photo routes -----------------
@api_router.post("/photos")
async def create_photo(payload: PhotoCreate):
    photo_id = str(uuid.uuid4())
    ext = payload.extension.lower().strip(".") or "png"
    storage_path = f"{APP_NAME}/photos/{photo_id}.{ext}"
    img_bytes = decode_base64_image(payload.image_data)
    try:
        put_object(storage_path, img_bytes, mime_for_ext(ext))
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("upload failed")
        raise HTTPException(status_code=500, detail=f"Upload failed: {e}")

    share_token = secrets.token_urlsafe(16)
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    doc = {
        "id": photo_id,
        "storage_path": storage_path,
        "layout": payload.layout,
        "event_id": payload.event_id,
        "template_id": payload.template_id,
        "media_type": payload.media_type,
        "extension": ext,
        "share_token": share_token,
        "expires_at": expires_at.isoformat(),
        "download_count": 0,
        "print_count": 0,
        "size": len(img_bytes),
        "is_deleted": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await supabase.table("photos").insert(doc).execute()

    if payload.event_id:
        await supabase.rpc("increment_photo_count", {"event_id_param": payload.event_id}).execute()

    return doc


@api_router.get("/photos")
async def list_photos(
    limit: int = 24,
    skip: int = 0,
    event_id: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    query = supabase.table("photos").select("*").eq("is_deleted", False)
    if event_id:
        query = query.eq("event_id", event_id)
    result = await query.order("created_at", desc=True).range(skip, skip + limit - 1).execute()
    return result.data


@api_router.get("/photos/public")
async def list_public_photos(limit: int = 12):
    result = await supabase.table("photos").select(
        "id, share_token, layout, created_at"
    ).eq("is_deleted", False).order("created_at", desc=True).limit(limit).execute()
    return result.data


@api_router.delete("/photos/{photo_id}")
async def delete_photo(photo_id: str, user: dict = Depends(get_current_user)):
    result = await supabase.table("photos").update({"is_deleted": True}).eq("id", photo_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Photo not found")
    return {"ok": True}


@api_router.get("/photos/{photo_id}/qr")
async def photo_qr(photo_id: str, request: Request):
    result = await supabase.table("photos").select("*").eq("id", photo_id).eq(
        "is_deleted", False
    ).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Photo not found")
    photo = result.data[0]
    origin = request.headers.get("origin") or request.headers.get("referer") or str(request.base_url)
    from urllib.parse import urlparse
    parsed = urlparse(origin)
    origin_url = f"{parsed.scheme}://{parsed.netloc}"
    share_url = f"{origin_url}/share/{photo['share_token']}"
    img = qrcode.make(share_url)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return Response(content=buf.getvalue(), media_type="image/png", headers={"X-Share-Url": share_url})


@api_router.get("/share/{token}")
async def share_info(token: str):
    result = await supabase.table("photos").select("*").eq("share_token", token).eq(
        "is_deleted", False
    ).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Link not found or expired")
    photo = result.data[0]
    try:
        expires = datetime.fromisoformat(photo["expires_at"])
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires < datetime.now(timezone.utc):
            raise HTTPException(status_code=410, detail="Link expired")
    except (KeyError, ValueError):
        pass
    return {
        "id": photo["id"],
        "layout": photo["layout"],
        "media_type": photo.get("media_type", "image"),
        "extension": photo.get("extension", "png"),
        "created_at": photo["created_at"],
        "expires_at": photo["expires_at"],
        "download_url": f"/api/share/{token}/file",
    }


@api_router.get("/share/{token}/file")
async def share_file(token: str, download: int = 0):
    result = await supabase.table("photos").select("*").eq("share_token", token).eq(
        "is_deleted", False
    ).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Not found")
    photo = result.data[0]
    try:
        expires = datetime.fromisoformat(photo["expires_at"])
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires < datetime.now(timezone.utc):
            raise HTTPException(status_code=410, detail="Link expired")
    except (KeyError, ValueError):
        pass
    data, ct = get_object(photo["storage_path"])
    if download:
        await supabase.rpc("increment_download_count", {"photo_id_param": photo["id"]}).execute()
    headers = {}
    if download:
        ext = photo.get("extension", "png")
        headers["Content-Disposition"] = f'attachment; filename="jekapicts-{photo["id"][:8]}.{ext}"'
    return Response(content=data, media_type=ct or mime_for_ext(photo.get("extension", "png")), headers=headers)


@api_router.post("/photos/{photo_id}/print")
async def mark_print(photo_id: str):
    result = await supabase.table("photos").select("id").eq("id", photo_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Photo not found")
    await supabase.rpc("increment_print_count", {"photo_id_param": photo_id}).execute()
    return {"ok": True}


# ----------------- Template routes -----------------
@api_router.get("/templates")
async def list_templates():
    result = await supabase.table("templates").select("*").order("created_at", desc=True).execute()
    return result.data


@api_router.get("/templates/{tid}")
async def get_template(tid: str):
    result = await supabase.table("templates").select("*").eq("id", tid).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Template not found")
    return result.data[0]


@api_router.post("/templates")
async def create_template(payload: TemplateCreate, user: dict = Depends(get_current_user)):
    t = TemplateModel(**payload.model_dump())
    doc = t.model_dump()
    doc["is_preset"] = False
    await supabase.table("templates").insert(doc).execute()
    return doc


@api_router.put("/templates/{tid}")
async def update_template(tid: str, payload: TemplateCreate, user: dict = Depends(get_current_user)):
    result = await supabase.table("templates").update(payload.model_dump()).eq("id", tid).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Template not found")
    return result.data[0]


@api_router.delete("/templates/{tid}")
async def delete_template(tid: str, user: dict = Depends(get_current_user)):
    check = await supabase.table("templates").select("id, is_preset").eq("id", tid).execute()
    if not check.data:
        raise HTTPException(status_code=404, detail="Template not found")
    if check.data[0].get("is_preset"):
        raise HTTPException(status_code=400, detail="Cannot delete preset template")
    await supabase.table("templates").delete().eq("id", tid).execute()
    return {"ok": True}


# ----------------- Asset routes -----------------
@api_router.post("/assets")
async def upload_asset(
    file: UploadFile = File(...),
    kind: str = Form("decoration"),
    name: str = Form(""),
    user: dict = Depends(get_current_user),
):
    if kind not in ("decoration", "template_bg", "overlay"):
        raise HTTPException(status_code=400, detail="Invalid kind")
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 10MB)")
    asset_id = str(uuid.uuid4())
    ext = (file.filename or "").split(".")[-1].lower() if "." in (file.filename or "") else "png"
    if ext not in ("png", "jpg", "jpeg", "webp", "gif"):
        ext = "png"
    storage_path = f"{APP_NAME}/assets/{kind}/{asset_id}.{ext}"
    content_type = file.content_type or mime_for_ext(ext)
    try:
        put_object(storage_path, data, content_type)
    except Exception as e:
        logger.exception("asset upload failed")
        raise HTTPException(status_code=500, detail=f"Upload failed: {e}")
    doc = {
        "id": asset_id,
        "kind": kind,
        "name": name or (file.filename or asset_id),
        "storage_path": storage_path,
        "content_type": content_type,
        "extension": ext,
        "size": len(data),
        "is_deleted": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await supabase.table("assets").insert(doc).execute()
    doc["url"] = f"/api/assets/{asset_id}/file"
    return doc


@api_router.get("/assets")
async def list_assets(kind: Optional[str] = None):
    query = supabase.table("assets").select("*").eq("is_deleted", False)
    if kind:
        query = query.eq("kind", kind)
    result = await query.order("created_at", desc=True).execute()
    items = result.data
    for a in items:
        a["url"] = f"/api/assets/{a['id']}/file"
    return items


@api_router.get("/assets/{aid}/file")
async def get_asset_file(aid: str):
    result = await supabase.table("assets").select("*").eq("id", aid).eq(
        "is_deleted", False
    ).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Asset not found")
    a = result.data[0]
    data, ct = get_object(a["storage_path"])
    return Response(content=data, media_type=a.get("content_type") or ct)


@api_router.delete("/assets/{aid}")
async def delete_asset(aid: str, user: dict = Depends(get_current_user)):
    result = await supabase.table("assets").update({"is_deleted": True}).eq("id", aid).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Asset not found")
    return {"ok": True}


# ----------------- Event routes -----------------
def _gen_session_code(n: int = 6) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(n))


@api_router.get("/events")
async def list_events(user: dict = Depends(get_current_user)):
    result = await supabase.table("events").select("*").order("created_at", desc=True).execute()
    return result.data


@api_router.get("/events/code/{code}")
async def event_by_code(code: str):
    result = await supabase.table("events").select("*").eq(
        "session_code", code.upper()
    ).eq("is_active", True).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Event not found")
    return result.data[0]


@api_router.post("/events")
async def create_event(payload: EventCreate, user: dict = Depends(get_current_user)):
    code = _gen_session_code()
    while True:
        existing = await supabase.table("events").select("id").eq(
            "session_code", code
        ).execute()
        if not existing.data:
            break
        code = _gen_session_code()
    doc = EventModel(**payload.model_dump(), session_code=code).model_dump()
    await supabase.table("events").insert(doc).execute()
    return doc


@api_router.put("/events/{eid}")
async def update_event(eid: str, payload: EventCreate, user: dict = Depends(get_current_user)):
    result = await supabase.table("events").update(payload.model_dump()).eq("id", eid).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Event not found")
    return result.data[0]


@api_router.delete("/events/{eid}")
async def delete_event(eid: str, user: dict = Depends(get_current_user)):
    result = await supabase.table("events").delete().eq("id", eid).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"ok": True}


# ----------------- Admin stats -----------------
@api_router.get("/stats")
async def stats(user: dict = Depends(get_current_user)):
    today_start = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    ).isoformat()

    total_photos_res = await supabase.table("photos").select(
        "*", count="exact"
    ).eq("is_deleted", False).execute()
    total_photos = total_photos_res.count or 0

    today_photos_res = await supabase.table("photos").select(
        "*", count="exact"
    ).eq("is_deleted", False).gte("created_at", today_start).execute()
    today_photos = today_photos_res.count or 0

    total_events_res = await supabase.table("events").select("*", count="exact").execute()
    total_events = total_events_res.count or 0

    total_templates_res = await supabase.table("templates").select("*", count="exact").execute()
    total_templates = total_templates_res.count or 0

    agg_result = await supabase.rpc("get_photo_stats").execute()
    agg = agg_result.data or {}
    total_prints = agg.get("total_prints", 0)
    total_downloads = agg.get("total_downloads", 0)
    total_size = agg.get("storage_bytes", 0)

    days = []
    for i in range(6, -1, -1):
        d_start = (datetime.now(timezone.utc) - timedelta(days=i)).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        d_end = d_start + timedelta(days=1)
        res = await supabase.table("photos").select("*", count="exact").eq(
            "is_deleted", False
        ).gte("created_at", d_start.isoformat()).lt("created_at", d_end.isoformat()).execute()
        days.append({"date": d_start.strftime("%a"), "count": res.count or 0})

    return {
        "total_photos": total_photos,
        "today_photos": today_photos,
        "total_events": total_events,
        "total_templates": total_templates,
        "total_prints": total_prints,
        "total_downloads": total_downloads,
        "storage_bytes": total_size,
        "last_7_days": days,
    }


# ----------------- Health -----------------
@api_router.get("/")
async def root():
    return {"app": "Jekapicts Photobooth", "status": "ok"}


# Mount router & middleware
app.include_router(api_router)

cors_origins = os.environ.get("CORS_ORIGINS", "*")
allow_origins = ["*"] if cors_origins.strip() == "*" else [o.strip() for o in cors_origins.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
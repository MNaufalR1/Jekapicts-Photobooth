"""LiCoWa Photobooth - Comprehensive backend integration tests.

Covers: health, auth (login/me/logout), templates CRUD, events CRUD,
photos (upload/list/delete/print), share links + file download, QR code, stats.
"""
import os
import base64
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://licowa-booth.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@licowa.io"
ADMIN_PASSWORD = "admin123"

# 4x4 transparent PNG (valid, tiny)
TINY_PNG_B64 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFUlEQVR42mNk"
    "YGBgZGBgYGBgYGAAAAAEAAEnNCcKAAAAAElFTkSuQmCC"
)


# --------------- Fixtures ---------------
@pytest.fixture()
def api_client():
    """Fresh unauthenticated session per test (no cookie persistence)."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def auth_session():
    """Admin-authenticated session (cookie + bearer)."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=30)
    if r.status_code != 200:
        pytest.skip(f"Login failed: {r.status_code} {r.text}")
    token = r.json().get("token")
    s.headers.update({"Authorization": f"Bearer {token}"})
    return s


# --------------- Health ---------------
class TestHealth:
    def test_root_ok(self, api_client):
        r = api_client.get(f"{API}/", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "ok"
        assert "LiCoWa" in data.get("app", "")


# --------------- Auth ---------------
class TestAuth:
    def test_login_success_sets_cookie(self, api_client):
        r = api_client.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "token" in data and isinstance(data["token"], str) and len(data["token"]) > 20
        assert data["user"]["email"] == ADMIN_EMAIL
        assert data["user"]["role"] == "admin"
        # Cookie should be set
        assert "access_token" in r.cookies, f"access_token cookie not in response: {r.cookies}"

    def test_login_invalid_creds_401(self, api_client):
        r = api_client.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrongpass"}, timeout=15)
        assert r.status_code == 401

    def test_me_with_bearer(self, auth_session):
        r = auth_session.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"

    def test_me_with_cookie_only(self, api_client):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200
        # Use cookie only (no bearer header)
        r2 = s.get(f"{API}/auth/me", timeout=15)
        assert r2.status_code == 200
        assert r2.json()["email"] == ADMIN_EMAIL

    def test_me_no_auth(self, api_client):
        s = requests.Session()
        r = s.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 401


# --------------- Templates ---------------
class TestTemplates:
    def test_list_templates_public_min_5_presets(self, api_client):
        r = api_client.get(f"{API}/templates", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        presets = [t for t in data if t.get("is_preset")]
        assert len(presets) >= 5, f"Expected >=5 presets, got {len(presets)}"
        # Validate template shape
        for t in presets[:5]:
            assert "id" in t and "name" in t and "layout" in t

    def test_create_template_requires_auth(self, api_client):
        r = api_client.post(f"{API}/templates", json={"name": "TEST_no_auth"}, timeout=15)
        assert r.status_code == 401

    def test_create_and_delete_user_template(self, auth_session):
        payload = {
            "name": "TEST_Template_Custom",
            "description": "created by tests",
            "layout": "strip-4",
            "bg_color": "#ff00ff",
        }
        r = auth_session.post(f"{API}/templates", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        t = r.json()
        assert t["name"] == payload["name"]
        assert t["is_preset"] is False
        tid = t["id"]

        # GET verify persistence
        r2 = auth_session.get(f"{API}/templates/{tid}", timeout=15)
        assert r2.status_code == 200
        assert r2.json()["bg_color"] == "#ff00ff"

        # Delete user template OK
        r3 = auth_session.delete(f"{API}/templates/{tid}", timeout=15)
        assert r3.status_code == 200

        # Verify gone
        r4 = auth_session.get(f"{API}/templates/{tid}", timeout=15)
        assert r4.status_code == 404

    def test_delete_preset_template_fails(self, auth_session, api_client):
        r = api_client.get(f"{API}/templates", timeout=15)
        presets = [t for t in r.json() if t.get("is_preset")]
        assert presets, "No presets seeded"
        pid = presets[0]["id"]
        r2 = auth_session.delete(f"{API}/templates/{pid}", timeout=15)
        # Backend uses delete_one with filter, returns 404 if no match (preset filter excludes it)
        assert r2.status_code in (400, 403, 404), f"Expected error deleting preset, got {r2.status_code}"


# --------------- Events ---------------
class TestEvents:
    def test_event_by_code_default_licowa(self, api_client):
        r = api_client.get(f"{API}/events/code/LICOWA", timeout=15)
        assert r.status_code == 200, r.text
        e = r.json()
        assert e["session_code"] == "LICOWA"
        assert e["is_active"] is True

    def test_event_by_code_lowercase_works(self, api_client):
        r = api_client.get(f"{API}/events/code/licowa", timeout=15)
        assert r.status_code == 200

    def test_event_by_code_not_found(self, api_client):
        r = api_client.get(f"{API}/events/code/ZZZZZZ", timeout=15)
        assert r.status_code == 404

    def test_list_events_requires_auth(self, api_client):
        r = api_client.get(f"{API}/events", timeout=15)
        assert r.status_code == 401

    def test_create_and_delete_event(self, auth_session):
        payload = {"name": "TEST_Event_Auto", "description": "pytest event"}
        r = auth_session.post(f"{API}/events", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        e = r.json()
        assert e["name"] == "TEST_Event_Auto"
        assert e["session_code"] and len(e["session_code"]) == 6
        eid = e["id"]

        # Delete requires auth - confirm with no-auth attempt
        no_auth = requests.delete(f"{API}/events/{eid}", timeout=15)
        assert no_auth.status_code == 401

        # Delete with auth succeeds
        r2 = auth_session.delete(f"{API}/events/{eid}", timeout=15)
        assert r2.status_code == 200


# --------------- Photos + Share + QR ---------------
class TestPhotos:
    @pytest.fixture(scope="class")
    def uploaded_photo(self, auth_session):
        """Upload one photo for reuse across share/print/qr tests."""
        r = requests.post(
            f"{API}/photos",
            json={"image_data": TINY_PNG_B64, "layout": "strip-4", "extension": "png"},
            timeout=60,
        )
        assert r.status_code == 200, f"Photo upload failed: {r.status_code} {r.text}"
        data = r.json()
        assert "id" in data and "share_token" in data and "expires_at" in data
        assert data["size"] > 0
        yield data
        # cleanup
        try:
            auth_session.delete(f"{API}/photos/{data['id']}", timeout=15)
        except Exception:
            pass

    def test_create_photo_no_auth(self, uploaded_photo):
        # uploaded_photo fixture already proves no-auth creation works
        assert uploaded_photo["share_token"]
        assert uploaded_photo["download_count"] == 0
        assert uploaded_photo["print_count"] == 0

    def test_list_photos_requires_auth(self, api_client):
        r = api_client.get(f"{API}/photos", timeout=15)
        assert r.status_code == 401

    def test_list_photos_auth(self, auth_session, uploaded_photo):
        r = auth_session.get(f"{API}/photos?limit=5", timeout=15)
        assert r.status_code == 200
        photos = r.json()
        assert isinstance(photos, list)
        ids = [p["id"] for p in photos]
        assert uploaded_photo["id"] in ids

    def test_public_photos(self, api_client, uploaded_photo):
        r = api_client.get(f"{API}/photos/public?limit=10", timeout=15)
        assert r.status_code == 200
        photos = r.json()
        assert isinstance(photos, list)
        # Should contain our uploaded photo
        ids = [p["id"] for p in photos]
        assert uploaded_photo["id"] in ids
        # Should NOT expose storage_path
        for p in photos:
            assert "storage_path" not in p

    def test_share_metadata(self, api_client, uploaded_photo):
        token = uploaded_photo["share_token"]
        r = api_client.get(f"{API}/share/{token}", timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["id"] == uploaded_photo["id"]
        assert data["layout"] == "strip-4"
        assert "download_url" in data

    def test_share_invalid_token_404(self, api_client):
        r = api_client.get(f"{API}/share/invalid_token_xyz", timeout=15)
        assert r.status_code == 404

    def test_share_file_no_download(self, api_client, uploaded_photo):
        token = uploaded_photo["share_token"]
        r = api_client.get(f"{API}/share/{token}/file", timeout=30)
        assert r.status_code == 200
        assert "image" in r.headers.get("content-type", "").lower()
        assert len(r.content) > 0
        # No Content-Disposition (no download)
        assert "attachment" not in r.headers.get("content-disposition", "").lower()

    def test_share_file_download_increments_count(self, api_client, auth_session, uploaded_photo):
        token = uploaded_photo["share_token"]
        pid = uploaded_photo["id"]

        # Get count before via stats or photo list
        before_list = auth_session.get(f"{API}/photos?limit=50", timeout=15).json()
        before = next((p for p in before_list if p["id"] == pid), {})
        before_count = before.get("download_count", 0)

        r = api_client.get(f"{API}/share/{token}/file?download=1", timeout=30)
        assert r.status_code == 200
        cd = r.headers.get("content-disposition", "")
        assert "attachment" in cd.lower()
        assert "licowa-" in cd.lower()

        after_list = auth_session.get(f"{API}/photos?limit=50", timeout=15).json()
        after = next((p for p in after_list if p["id"] == pid), {})
        assert after.get("download_count", 0) == before_count + 1

    def test_qr_returns_png(self, api_client, uploaded_photo):
        r = api_client.get(f"{API}/photos/{uploaded_photo['id']}/qr", timeout=15)
        assert r.status_code == 200
        assert r.headers.get("content-type") == "image/png"
        # PNG magic bytes
        assert r.content[:8] == b"\x89PNG\r\n\x1a\n"
        assert "X-Share-Url" in r.headers

    def test_print_increments_count(self, api_client, auth_session, uploaded_photo):
        pid = uploaded_photo["id"]
        before_list = auth_session.get(f"{API}/photos?limit=50", timeout=15).json()
        before = next((p for p in before_list if p["id"] == pid), {})
        before_count = before.get("print_count", 0)

        r = api_client.post(f"{API}/photos/{pid}/print", timeout=15)
        assert r.status_code == 200
        assert r.json().get("ok") is True

        after_list = auth_session.get(f"{API}/photos?limit=50", timeout=15).json()
        after = next((p for p in after_list if p["id"] == pid), {})
        assert after.get("print_count", 0) == before_count + 1

    def test_delete_photo_requires_auth(self, api_client, uploaded_photo):
        r = api_client.delete(f"{API}/photos/{uploaded_photo['id']}", timeout=15)
        assert r.status_code == 401

    def test_soft_delete_photo(self, auth_session):
        # Upload a fresh photo just for this delete test
        r = requests.post(
            f"{API}/photos",
            json={"image_data": TINY_PNG_B64, "layout": "strip-4", "extension": "png"},
            timeout=60,
        )
        assert r.status_code == 200
        pid = r.json()["id"]
        token = r.json()["share_token"]

        r2 = auth_session.delete(f"{API}/photos/{pid}", timeout=15)
        assert r2.status_code == 200

        # Share link should now 404 (soft-deleted)
        r3 = requests.get(f"{API}/share/{token}", timeout=15)
        assert r3.status_code == 404


# --------------- Assets (decorations & template_bg) ---------------
class TestAssets:
    @pytest.fixture(scope="class")
    def png_bytes(self):
        return base64.b64decode(TINY_PNG_B64)

    def test_upload_requires_auth(self, png_bytes):
        # No auth - should be 401
        files = {"file": ("test.png", png_bytes, "image/png")}
        data = {"kind": "decoration", "name": "TEST_no_auth_asset"}
        r = requests.post(f"{API}/assets", files=files, data=data, timeout=15)
        assert r.status_code == 401, r.text

    def test_upload_decoration(self, auth_session, png_bytes):
        files = {"file": ("test_deco.png", png_bytes, "image/png")}
        data = {"kind": "decoration", "name": "TEST_decoration"}
        # multipart - drop the Content-Type header so requests picks the right boundary
        s = requests.Session()
        s.headers.update({"Authorization": auth_session.headers["Authorization"]})
        r = s.post(f"{API}/assets", files=files, data=data, timeout=30)
        assert r.status_code == 200, r.text
        a = r.json()
        assert "id" in a and "url" in a and "storage_path" in a
        assert a["kind"] == "decoration"
        assert a["url"] == f"/api/assets/{a['id']}/file"
        # Stash id for later tests via pytest user attribute
        TestAssets.deco_id = a["id"]

    def test_upload_template_bg(self, auth_session, png_bytes):
        files = {"file": ("test_bg.png", png_bytes, "image/png")}
        data = {"kind": "template_bg", "name": "TEST_bg"}
        s = requests.Session()
        s.headers.update({"Authorization": auth_session.headers["Authorization"]})
        r = s.post(f"{API}/assets", files=files, data=data, timeout=30)
        assert r.status_code == 200, r.text
        a = r.json()
        assert a["kind"] == "template_bg"
        TestAssets.bg_id = a["id"]

    def test_invalid_kind_400(self, auth_session, png_bytes):
        files = {"file": ("test.png", png_bytes, "image/png")}
        data = {"kind": "invalid_kind", "name": "TEST_bad"}
        s = requests.Session()
        s.headers.update({"Authorization": auth_session.headers["Authorization"]})
        r = s.post(f"{API}/assets", files=files, data=data, timeout=30)
        assert r.status_code == 400, r.text

    def test_list_all_assets_public(self, api_client):
        r = api_client.get(f"{API}/assets", timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        ids = [a["id"] for a in items]
        assert getattr(TestAssets, "deco_id", None) in ids
        assert getattr(TestAssets, "bg_id", None) in ids
        for a in items:
            assert "url" in a
            assert "_id" not in a

    def test_list_filter_by_kind(self, api_client):
        r = api_client.get(f"{API}/assets", params={"kind": "decoration"}, timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert all(a["kind"] == "decoration" for a in items)
        ids = [a["id"] for a in items]
        assert getattr(TestAssets, "deco_id", None) in ids
        assert getattr(TestAssets, "bg_id", None) not in ids

    def test_get_asset_file(self, api_client, png_bytes):
        aid = getattr(TestAssets, "deco_id", None)
        assert aid, "decoration not uploaded"
        r = api_client.get(f"{API}/assets/{aid}/file", timeout=30)
        assert r.status_code == 200
        assert r.headers.get("content-type", "").startswith("image/png")
        assert len(r.content) > 0
        # Bytes match
        assert r.content == png_bytes

    def test_delete_requires_auth(self, api_client):
        aid = getattr(TestAssets, "deco_id", None)
        r = api_client.delete(f"{API}/assets/{aid}", timeout=15)
        assert r.status_code == 401

    def test_delete_soft_removes_from_list(self, auth_session):
        aid = getattr(TestAssets, "bg_id", None)
        r = auth_session.delete(f"{API}/assets/{aid}", timeout=15)
        assert r.status_code == 200
        # Asset should disappear from list
        r2 = requests.get(f"{API}/assets", timeout=15)
        ids = [a["id"] for a in r2.json()]
        assert aid not in ids
        # And file endpoint 404s
        r3 = requests.get(f"{API}/assets/{aid}/file", timeout=15)
        assert r3.status_code == 404

    def test_cleanup_decoration(self, auth_session):
        aid = getattr(TestAssets, "deco_id", None)
        if aid:
            auth_session.delete(f"{API}/assets/{aid}", timeout=15)


# --------------- Photos: video & gif media types ---------------
class TestPhotoMediaTypes:
    def test_video_webm_upload_and_share(self, auth_session):
        # tiny "webm" payload (not a real webm but bytes-roundtrip is what we test)
        fake_webm = base64.b64encode(b"\x1aE\xdf\xa3FAKEWEBMDATA").decode()
        r = requests.post(
            f"{API}/photos",
            json={"image_data": fake_webm, "layout": "strip-4",
                  "media_type": "video", "extension": "webm"},
            timeout=60,
        )
        assert r.status_code == 200, r.text
        p = r.json()
        assert p["media_type"] == "video"
        assert p["extension"] == "webm"
        token = p["share_token"]

        info = requests.get(f"{API}/share/{token}", timeout=15)
        assert info.status_code == 200
        meta = info.json()
        assert meta["media_type"] == "video"
        assert meta["extension"] == "webm"

        f = requests.get(f"{API}/share/{token}/file", timeout=30)
        assert f.status_code == 200
        ct = f.headers.get("content-type", "").lower()
        assert "video/webm" in ct or "webm" in ct, f"Got content-type: {ct}"

        auth_session.delete(f"{API}/photos/{p['id']}", timeout=15)

    def test_gif_upload(self, auth_session):
        fake_gif = base64.b64encode(b"GIF89a\x01\x00\x01\x00\x00\x00\x00").decode()
        r = requests.post(
            f"{API}/photos",
            json={"image_data": fake_gif, "layout": "strip-4",
                  "media_type": "gif", "extension": "gif"},
            timeout=60,
        )
        assert r.status_code == 200, r.text
        p = r.json()
        assert p["media_type"] == "gif"
        assert p["extension"] == "gif"

        f = requests.get(f"{API}/share/{p['share_token']}/file", timeout=30)
        assert f.status_code == 200
        ct = f.headers.get("content-type", "").lower()
        assert "gif" in ct, f"Got content-type: {ct}"

        auth_session.delete(f"{API}/photos/{p['id']}", timeout=15)


# --------------- Stats ---------------
class TestStats:
    def test_stats_requires_auth(self, api_client):
        r = api_client.get(f"{API}/stats", timeout=15)
        assert r.status_code == 401

    def test_stats_shape(self, auth_session):
        r = auth_session.get(f"{API}/stats", timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        for k in ["total_photos", "today_photos", "total_events", "total_templates",
                  "total_prints", "total_downloads", "storage_bytes", "last_7_days"]:
            assert k in data, f"Missing key {k} in stats"
        assert isinstance(data["last_7_days"], list)
        assert len(data["last_7_days"]) == 7
        for d in data["last_7_days"]:
            assert "date" in d and "count" in d
            assert isinstance(d["count"], int)

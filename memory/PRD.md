# LiCoWa Photobooth — PRD

## Problem Statement
Build a modern, premium web-based photobooth app (LiCoWa-style) for events, weddings, graduations, campus booths, and mall tenants. Stack: FastAPI + MongoDB + React + Tailwind + Framer Motion. Includes JWT admin auth, Emergent object storage, QR download links, photostrip editor, and AI background removal.

## Architecture
- **Backend**: FastAPI single-file `server.py` with `/api/*` router. Auth (JWT + bcrypt + httpOnly cookie + Bearer header), Photos (upload to Emergent object storage), Templates (CRUD), Events (CRUD with session_code), Share (public QR file), Stats.
- **Frontend**: React 19 + react-router-dom 7. Tailwind + shadcn/ui + Framer Motion. Three contexts: Theme (light/dark), Auth (admin), Session (capture state).
- **Storage**: Emergent Object Storage for photos. MongoDB stores all metadata.
- **Design**: Outfit/Inter typography, glassmorphism, violet-blue accent gradient, ambient glow.

## User Personas
1. **Event guest** — anonymous; takes photos, customizes strip, downloads via QR.
2. **Event organizer / Admin** — creates events with session codes, manages templates and photos, monitors stats.

## Core Requirements (static)
- Web-based, browser-only camera (no install).
- Responsive (desktop/tablet/mobile), light/dark mode.
- Photostrip editor with drag stickers/text, custom bg/font/colors.
- QR-code download with 7-day link expiration.
- Direct print to 4R / square / photostrip.
- Admin dashboard with stats, photos, templates, events.

## Implemented (2026-02-11)
### Backend
- JWT auth (admin seeded on startup): login, logout, me.
- Templates: 5 preset + create/update/delete (admin).
- Events: default "Open Booth / LICOWA" + admin CRUD + public lookup by code.
- Photos: upload base64 → Emergent storage → MongoDB doc with 7d expiring share_token. Supports `media_type` ∈ {image, gif, video} with `extension` ∈ {png, gif, webm}.
- Share endpoints: `/share/{token}` metadata + `/share/{token}/file?download=1` (sets Content-Disposition + increments counter).
- QR endpoint: PNG bytes for the share URL.
- Stats: today/total photos, prints, downloads, templates, events, storage bytes, last 7 days.
- **Assets** (P1): `/api/assets` multipart upload (admin) — kinds `decoration` (PNG stickers) & `template_bg`; public list/filter/file; admin delete (soft).

## Implemented (2026-02-11 — P1 iteration)
- **Persistent template-background image upload**: admin uploads PNG/JPG/WEBP via Assets page → kind=`template_bg`. Available in AdminTemplates form + Editor sidebar to attach to any template.
- **Video greeting recording**: new "Video Greeting" mode in Start → Booth records 10s via MediaRecorder (webm), uploads to storage with `media_type=video`, skips editor, goes straight to Result. Result + Share render `<video>` players.
- **Real animated GIF export**: when `mediaType=gif`, Editor encodes a real `image/gif` using **gifenc** (boomerang frames, 480x360, 100ms delay) on Finalize and uploads with extension=gif.
- **Decoration PNG asset library**: admin uploads transparent PNGs (kind=`decoration`); Editor shows them in a sidebar grid; click adds a draggable image overlay that is baked into the final canvas on export.

### Frontend
- **Landing** (`/`): hero with floating cards, features bento, templates preview, masonry gallery, final CTA, footer.
- **Templates** (`/templates`): preset library.
- **Gallery** (`/gallery`): public masonry from latest uploads.
- **Start** (`/start`): pick template + capture mode (photo / GIF-boomerang) + count (1–4) + optional session code.
- **Booth** (`/booth`): fullscreen camera with cinematic countdown, flash, shutter sound (Web Audio), filter ribbon (Natural/Soft/Vibrant/Noir/Warm/Cool/Dreamy), beauty filter, mirror toggle, front/back camera, ambient music toggle (background piano), 1–4 shots or 8-frame GIF burst.
- **Editor** (`/editor`): live photostrip preview built on canvas; drag-drop stickers + custom text overlays via Framer Motion; layout switcher; bg/text/accent color pickers; font picker; AI Background Removal (client-side `@imgly/background-removal`, applies accent gradient background); finalize uploads to backend.
- **Result** (`/result`): big QR, share URL, copy link, Download, Print (opens print window at 4R), Share (Web Share API fallback), Take another.
- **Share** (`/share/:token`): public download page (no auth) with expiration date.
- **Admin Login** (`/admin/login`): JWT email/password.
- **Admin Dashboard** (`/admin`): 6 stat cards, last-7-day chart, storage card.
- **Admin Photos** (`/admin/photos`): grid + download/open/delete.
- **Admin Templates** (`/admin/templates`): create + delete (presets locked).
- **Admin Events** (`/admin/events`): list, create (auto session code), copy code, delete.
- **Navbar**: floating glass pill, theme toggle, Launch CTA, mobile hamburger menu.

## Backlog / Next
- **P1**: persistent custom background image upload on templates (currently colors-only); upload PNG decoration assets in editor; video greeting recording; auto-collage layout; multi-photographer / multi-staff admin roles.
- **P2**: rate-limit / size-cap on POST /api/photos (currently public — flagged by testing agent); brute-force lockout on /api/auth/login; tighten CORS to explicit origin when credentials enabled; secure=True cookies in production; split server.py into routers.
- **P2**: Stripe-based "Premium Event" plans (revenue suggestion).
- **P2**: real GIF encoding (currently captures frames but renders a single static composition — could export animated GIF via gif.js).

## Test Credentials
- Admin: `admin@licowa.io` / `admin123`
- Default event session code: `LICOWA`

## Status
- Backend: **29/29 tests pass** (iteration_1.json).
- Frontend: ~90% pass (iteration_2.json) — bugs fixed: logout redirect, mobile navbar, public templates filter, hide navbar on /admin.

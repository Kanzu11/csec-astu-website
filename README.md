# CSEC ASTU Website (`csec-astu.org`)

Public website and non-coder Officer Admin for the **Computer Science & Engineering Club at Adama Science and Technology University**, built to introduce the club to tech companies in under 30 seconds at **$0 running cost**.

## Features

- **Cinematic 3D Scroll-Through ("The keyboard writes the site"):**
  - Opens with a fast HTML-painted beat (`#static-boot`), followed by a 3-second 3D macro boot sequence (row-by-row backlight ignition, monitor flicker-on, key presses, crane reveal).
  - Native scroll moves the camera along a continuous Catmull-Rom spline through five lighting moods (`CSEC`, `ETCPC`, `BUILD`, `EVENTS`, `ASTU + ENTER`) while keyword keycaps lift off the board, decline toward the camera, and press in sequence.
  - Set inside a procedural **3D architectural studio** (acoustic oak slat wall, recessed window bays with Venetian blinds, floating shelf with framed club photos, anodized monitor light bar, warm tungsten wall-wash bias light, and coiled braided aviator cable).
  - Optimized for smoothness: `ImageData` procedural textures, pre-warmed keyword cap texture cache, conditional shadow map updates, unified DOM-to-3D scroll synchronization, adaptive DPR, and persistent WebGL canvas across route transitions.
- **Company-Focused Public Pages:**
  - `/` **Home** — 3D scroll story + marquee + 12-year milestone timeline (`2015 → 2026`).
  - `/work` **Divisions & Work** — 5 core divisions + Blockchain track, shipped systems (`colleges.astu.edu.et`, `CTFD-ASTU`, `Meri_AI`, `CampusFix`, `Qesem AI`), and verified record.
  - `/events` **Events & People** — Upcoming & past events, real club photo gallery, ETCPC album link, alumni spotlight (instant toggle in Admin), and consent-labelled alumni slots.
  - `/partner` **Partner With Us** — Four collaboration routes + inquiry form saved to the admin inbox, with an automatic one-click pre-filled `mailto:` fallback if Render is offline.
- **Fast Non-Coder Officer Admin (`/admin` or `Shift+A`):**
  - Password-protected session (`httpOnly` signed cookie + Bearer token).
  - Add, edit, hide/show, reorder (`↑`/`↓`), draft vs. publish, side-by-side live preview, and delete.
  - **Client-side WebP photo compression** (resizes to ≤1280px before upload for slow mobile data).
  - Alumni spotlight visibility toggle, Partner Inquiry Inbox, live data source indicator, **Simulate Render offline** test switch, and 1-click JSON/CSV backup exports.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Tailwind CSS v4, TanStack Query, Vite 6 |
| 3D Engine | Three.js 0.175 (procedural studio & hardware, zero external 3D models) |
| Backend | Zero-dependency Node.js 22 HTTP server (`node:http`, `node:crypto`) + Zod |
| Database | Built-in `node:sqlite` (`data/csec.db`) + local disk uploads (`data/uploads/`) |
| Fonts | Archivo & JetBrains Mono (Google Fonts, open license) |

## Local Setup (Node 22+)

```bash
npm install
cp .env.example .env    # optional: customize ADMIN_PASSWORD, SESSION_SECRET, URLs
npm run typecheck       # strict TypeScript check (client + server)
npm run dev             # API server (:3001) + Vite dev server (:5173)
```

Production build & run:

```bash
npm run build           # outputs static bundle to client/dist
npm start               # serves API + static frontend on PORT (default 3001)
```

## Environment Variables

See [`.env.example`](.env.example):

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (default `3001`, injected automatically by Render) |
| `ADMIN_PASSWORD` | Officer Admin password (default dev fallback: `csec-astu-2027` — **change in production**) |
| `SESSION_SECRET` | HMAC secret for session signing (auto-generated on Render via `render.yaml`) |
| `CORS_ORIGIN` | Allowed origins when hosting static frontend separately from Render API |
| `GOOGLE_SHEETS_WEBHOOK_URL` | Optional Apps Script webhook URL to mirror published items to a Google Sheet |
| `VITE_API_URL` | Optional base URL of the Render API when static frontend runs on Cloudflare Pages / Netlify |
| `VITE_GOOGLE_SHEETS_CSV_URL` | Optional published Google Sheets CSV export URL for Layer 2 backup |

## Zero-Cost 3-Tier Resilience ($0/month)

1. **Layer 1 — Render Free Tier (`render.yaml`)**: Runs the Node 22 API, SQLite database, uploaded photos, and Officer Admin. Client tries `GET /api/site` with a **2.5s timeout** so mobile visitors never stall on cold starts.
2. **Layer 2 — Google Sheets CSV Backup**: If Render is sleeping or unreachable, the frontend fetches `VITE_GOOGLE_SHEETS_CSV_URL` automatically and renders published rows.
3. **Layer 3 — Shipped JSON Snapshot (`client/public/content-snapshot.json`)**: Automatically regenerated on every admin publish and bundled directly into `client/dist/`. Even with both Render and Google Sheets unavailable, the site stays online and populated.

Recommended free deployment:
- **API + Admin:** Connect repo to Render using [`render.yaml`](render.yaml) (Free Web Service plan), and set `ADMIN_PASSWORD`.
- **Static Frontend (for true Render-off resilience):** Deploy `client/dist` on Cloudflare Pages or Netlify Free with `VITE_API_URL=https://<your-render-app>.onrender.com` and optional `VITE_GOOGLE_SHEETS_CSV_URL`.

## Backups & Admin Workflow

- **GitHub** stores all code, verified seed (`server/src/seed.ts`), and `client/public/content-snapshot.json`.
- **Admin → Build notes** provides 1-click **Download `snapshot.json`** and **Download Sheets CSV** buttons for manual snapshots into Google Drive / Google Sheets.
- **Permission check:** Real alumni profiles are only published with permission; sample cards carry a `SAMPLE` badge, and the Mukerem Ali spotlight can be toggled off instantly from the top of the Admin Content tab.

## 3-Minute Demo Video Checklist

1. **0:00 – 0:45:** Load Home, let the 3D boot crane finish, scroll through `CSEC → ETCPC → BUILD → EVENTS → ASTU + ENTER`, click a desk polaroid and show the 12-year timeline.
2. **0:45 – 1:15:** Open `/work`, `/events`, and `/partner` (note instant return to Home without reloading WebGL).
3. **1:15 – 2:15:** Open `/admin` (`Shift+A` or footer link), sign in, add a sample event with a photo (show WebP compression), preview side-by-side, publish, and view it live on `/events`.
4. **2:15 – 3:00:** Switch Render **off** (or stop the server / toggle **Simulate Render offline** in Admin → Build notes), reload `/`, `/work`, `/events`, and `/partner` to prove Layer 2/3 serves content seamlessly and Partner offers the pre-filled email fallback.

## Credits & Rules

- Club photographs belong to CSEC ASTU (previous site `csec-astu.netlify.app`), ASTU (`astu.edu.et`), and Seleda (`seleda.et`), compressed locally to WebP (no hotlinking).
- Material scans (`tex-oak.webp`, `tex-fabric.webp`, `tex-abs.webp`) are local WebP assets; the architectural studio, desk, keyboard, monitor, tower, and cables are procedural Three.js geometry.
- Fonts: **Archivo** and **JetBrains Mono** (Google Fonts, open licenses).
- No secrets, private member data, or local SQLite databases are committed to Git.
- Built by **CSEC ASTU Development Division**.

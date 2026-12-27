# CSEC ASTU Website

Public website + no-code admin for the Computer Science & Engineering Club
at Adama Science and Technology University. Audience: tech companies.
Scroll story: the keyboard writes the site. A realistic three.js
desk (PBR monitor, aluminium mechanical keyboard with bevelled
legend keycaps, glass tower with spinning fans, mouse, polaroid
prints) is the stage, composited over photographic room plates.
One master scroll timeline moves the camera side to side and up
and down through five rooms (club room, contest hall, lab, campus
evening, boardroom) while keyword keycaps lift off the board,
decline toward the camera and press in sequence (CSEC, ETCPC,
BUILD, EVENTS, ASTU + ENTER). Real club photos appear as prints on
the desk and the monitor wallpaper. Every button is a keycap,
sparse text, one chapter at a time.
The opening is the boot sequence performed by the real 3D scene:
black macro keycap in near-dark, backlight ignites row by row, the
monitor flickers on to the club photo, C S E C caps press on the
board, then the camera cranes back revealing the desk in the bright
club room as the hero type assembles. The first beat (black frame,
one keycap ignites, letterbox) is painted by the HTML before any
JavaScript runs. One velocity-damped master timeline drives the
camera spline (low hero, left track, over-shoulder, top-down, side
profile, wide reveal); each room plate also lights the desk through
image-based lighting built from the plate. No mode switch, no
frame-rate readout, one experience on every device.

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript 5.6, strict mode, client and server |
| Framework | React 19.2, single-page app, view switching in `App.tsx` |
| Bundler | Bun.build (Bun 1.3+), minified, lazy chunks for the 3D scene, inner pages and Admin |
| 3D | three.js 0.180.0, procedural desk, no external models, photographic room plates |
| Styling | Tailwind CSS v4 (4.1) plus hand-written CSS in `theme.css` for keycaps and the scroll story |
| Fonts | Archivo and JetBrains Mono (Google Fonts) |
| Data fetching | TanStack Query 5.100 |
| Server | Typed actions in `server/src/actions.ts`, validated with Zod 4.4, admin actions gated server-side to the verified owner |
| Database | SQLite through Drizzle ORM 0.45, SQL migrations in `drizzle/` |
| Uploads | Blob storage for admin photo uploads, keys in the database, never base64 in rows |
| Package manager | Bun (`bun.lock`, `packageManager: bun@1.3.10`). Node is not required; the build and server run on Bun |
| Hosting now | Muse Spaces runtime: static client bundle, actions endpoint, SQLite database and blob storage, shared by link |

### Run locally

```sh
bun install
bun run typecheck
bun run build        # server bundle + client bundle into client/dist
```

Inside Muse Spaces that is the whole loop: build, audit, share
link. Outside it, one piece is platform-provided:
`@hatch/space-sdk` supplies the typed action client, database,
blob storage and owner sign-in, and it is not on npm. The client,
scene, pages, admin UI, schema and seed are plain React, three.js
and Drizzle and carry over as is; to self-host you replace the
thin platform layer (`client/src/api.ts` and the action handlers)
with your own API over the same schema, as described under Setup.

### Deploy free (zero running cost)

Two honest routes, both free at club scale:

1. **Cloudflare Pages + Workers + D1 (recommended).** Pages hosts
   the static client bundle for free with global CDN. A Worker
   serves the actions as API routes, D1 is SQLite so the Drizzle
   schema and migrations port directly, and R2 (or Workers KV)
   holds admin photo uploads. Custom domain `csec-astu.org`
   points at Pages. Cost at this traffic: zero.
2. **Render free web service.** One Bun service serves the client
   and the API, SQLite file on disk. Caveat: the free tier disk
   is ephemeral and the service sleeps when idle, so content
   edits can be lost on redeploy. That is why the resilience
   stack mirrors content to a Google Sheet and ships the verified
   seed in code: Render for the live app, Sheet for the human
   backup, seed JSON in the repo as the last resort.

Either way the repo is the source of truth: unzip the download
below, commit it to GitHub with every member committing from
their own account, and deploy from the repo.

## Real photographs & achievements

Club photos are the club's own, compressed to WebP and owned by the site
(never hotlinked). The small set drives the desk prints and monitor
wallpaper; large versions
lazy-load on inner pages and in the photo viewer.

| Photo | Source |
|---|---|
| HackFest award with Chapa banner | https://csec-astu.netlify.app/img1.jpg |
| ETCPC contest hall | https://www.astu.edu.et/Colleges/CoANS/images/sampledata/fruitshop/icpc.jpg |
| Club group photo | https://csec-astu.netlify.app/img3.jpg |
| Club session | https://csec-astu.netlify.app/fun3.jpg |
| Events collage | https://csec-astu.netlify.app/fun1.jpg |
| Mukerem Ali portrait | https://seleda.et/static/teams/mukerem.jpg |
| ETCPC 2026 album (linked, not copied) | https://photos.app.goo.gl/bDRBtLDqAEuCgYvT8 |

Verified record (nothing embellished):

- 3rd place, Ethio telecom CTF Hacking Competition, Cyber Security
  Awareness Month 2026, 400,000 ETB, Ammar Sabit, Lina R, Sirajudin Seid
  (CSEC ASTU LinkedIn).
- Hosts ETCPC, Ethiopia's ICPC pathway; 11th ETCPC 2026 at ASTU; ASTU team
  P-Solvers first to solve problems J and K (ETCPC Telegram).
- CPD Cup 2017 E.C. winners deQemers / Null_pointers / Magi; Data Science +
  Frontend bootcamp winners; Portal Project winners Thanatos-Coders
  (CSEC Telegram).
- GitHub projects: Meri_AI, CampusFix, Qesem AI, HackScore-AI, CTFD-ASTU,
  csecportal (github.com/CSEC-ASTU).
- Alumni spotlight: Mukerem Ali Nur, Team Andalus, ICPC World Finalist
  2021 (Dhaka, first Ethiopian team), two-time ECPC gold medalist, AI/ML
  Engineer at Turing, Toptech IT co-founder, ethiocalendar author, Geez
  digit recognition researcher. Teammates Amir Kheiru and Mustefa Kamil
  also ICPC World Finalist 2021 (Seleda team page; ETCPC Telegram
  https://t.me/s/etcpc?before=229; github.com/mukerem).

> **Permission check before go-live:** the challenge brief requires
> permission before naming/picturing alumni and members. Confirm with
> Mukerem Ali and the people in the club photos. If anyone declines,
> hide it instantly with the **Spotlight on/off** toggle at the top of
> the Admin Content tab (hides the card and the portrait print). Alumni sample slots in the admin stay
> labelled SAMPLE until real, permissioned profiles replace them.

## The source folder

This folder is the full project, ready to commit to GitHub: client,
server, database migrations, photos, room plates, textures and this
README.

Deliberately left out of the folder: secrets and keys (there are none
in the source), the live database and partner inquiries (private
data), `node_modules`, build output and caches, and audit screenshots.
The `package.json` in the shared folder is the public one: local file
paths replaced with the matching public versions (three 0.180.0).

## Setup

You need [Bun](https://bun.sh) 1.3 or newer.

```sh
bun install
bun run typecheck   # client + server, strict TypeScript
bun run build       # server actions bundle + client bundle
```

The client entry is `client/index.html`; the 3D desk
(`client/src/scene.ts`, three.js) loads as a deferred chunk behind
the opening frame, and the Work, Events, Partner and Admin pages
are lazy chunks too, so a phone downloads the home experience
first. Content lives in one table (`content_items`) plus
`inquiries` and `site_settings`; see `server/src/schema.ts` and
the SQL migrations in `drizzle/`. First run seeds the verified
club content once through the `seedContent` action.

One honest caveat: this build runs on the Muse Spaces runtime,
and `@hatch/space-sdk` (typed actions, database, blob storage,
owner sign-in) is provided by that platform, not published on npm.
Everything else is standard React 19, three.js, Drizzle ORM and
Tailwind CSS v4. To self-host, keep the client as is and replace
the thin platform layer: `client/src/api.ts` becomes fetch calls
to your own API, and `server/src/actions.ts` becomes your server
routes over the same schema. The scene, pages, admin UI and
content model carry over unchanged.

## Platform choices

- **Zero running cost first.** The challenge brief asks for a
  site the club can keep alive for free. The resilience stack is
  Render (free tier) for the live app, a Google Sheet mirror of
  the content table as the human-readable backup, and the shipped
  JSON seed in `server/src/actions.ts` as the last resort: even
  with every service down, the site rebuilds its verified content
  from the repo alone.
- **One content table.** Divisions, projects, events, alumni and
  achievements are rows, not pages. A non-coder officer edits
  everything from the Admin tab: title, text, photo upload,
  draft/published, show/hide, ordering. No deploy needed for a
  content change.
- **Admin is server-gated.** Every admin action checks the
  verified site owner on the server; hiding buttons is never the
  security. In production this maps to an allow-listed sign-in
  for club officers with the same action surface.
- **Phone smoothness over effects.** One scroll timeline, capped
  pixel ratio, photographic plates instead of modelled rooms, no
  post-processing chain. If an effect costs frames on a mid-range
  phone, it does not ship.
- **Owned media only.** Every photo and texture is a WebP file in
  `client/src/assets`, served by the site itself. Nothing is
  hotlinked, so nothing breaks when another host changes.

## Backups

1. **GitHub is the primary backup.** Commit the unzipped folder;
   every team member commits from their own account so the
   history shows the whole team.
2. **Content backup:** export the `content_items` table to the
   club Google Sheet after any big admin editing session. The
   sheet is readable by officers who never touch code.
3. **Seed fallback:** the verified starting content is in code
   (`SEED` in `server/src/actions.ts`), so a fresh database
   repopulates itself on first run.
4. **Photos:** originals stay with the club (previous site, ASTU,
   Seleda, credited above). The WebP copies in the repo are the
   ones the site serves; keep the originals in club Drive.

Partner inquiries are private data. They live only in the
database and the Admin inbox, never in the repo or the zip.

## Project structure

```
client/
  index.html        opening frame painted before JS runs
  build.mjs         Bun client bundle (assets, lazy chunks)
  src/
    App.tsx         shell, keycap nav, view switching
    Home.tsx        scroll story, chapters, photo viewer
    scene.ts        the 3D desk (three.js, procedural)
    Pages.tsx       Work, Events & people, Partner
    Admin.tsx       no-code editor + partner inbox
    ui.tsx          footer, wordmark, keycap helpers
    photos.ts       photo manifest and credits
    assets/         WebP photos, room plates, textures, source zip
server/src/
  actions.ts        typed actions, admin gate, verified seed
  schema.ts         content_items, inquiries, site_settings
drizzle/            SQL migrations, applied in order
```

## Credits

Fonts: Archivo and JetBrains Mono (Google Fonts, open
licences). Wordmark redrawn as type. No external 3D models: the
desk is procedural three.js geometry with photographic material
scans (oak, woven fabric, matte ABS) and generated canvas textures.
Room plates are original generated photographic imagery (club room,
contest hall, lab, campus evening, boardroom), compressed to WebP;
the real ETCPC photo appears on the monitor and desk prints,
credited above.

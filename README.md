# Nestville

Broker-free accommodation finder for **students and working professionals** in Kolkata: find a
**mess, PG or flat** near your **college or office**, compare the real all-in monthly cost, rules,
safety and commute, take a 360° tour, message the owner and sign a digital agreement, all without
a broker.

Final-year B.Tech project (CSBS), Netaji Subhash Engineering College, Kolkata, 2024–25, by
**Sayak Pari, Juhi Kumari and Akash Kumar**, guided by **Dr. Priyajit Biswas**. This repository is
the full-stack rebuild of the team's original static frontend (not included in this repository); the
project report is in [`docs/report.pdf`](docs/report.pdf).

![Home page](docs/screenshots/home.png)

## Features

**Tenants**

- Search near any of 10 Kolkata colleges and offices (NSEC, JU, HITK, IEM, Salt Lake Sector V, …) or by locality, with distance and an estimated **commute** (walk, auto/bus or metro).
- Filters: type (mess, PG, flat), who can stay, **all-in monthly budget** (rent + food + electricity + extras), rent range, distance, sharing, food, amenities, safety (CCTV, female caretaker, …), late gate closing, verified only. Sort by distance, cost, rent, rating or newest. List and **map** views.
- Listing page: photo gallery, **360° room views** (Pannellum), video walk-through, **cost breakdown** per sharing type, rules, safety, amenities, nearby places, commute to any chosen college and a map. The exact address stays hidden (≈300 m circle) until the owner approves an agreement.
- Message owners (the owner's phone appears after your first message), **request an agreement**, sign it online and download the **PDF**. Save places, and review a place once you have a signed agreement.
- English, **Hindi and Bengali**; works on phones; keyboard and screen-reader friendly.

**Owners**

- "List your property" page from the report (Figure 7) and a **6-step wizard** with the original headings: type and who can stay → photos (≥3, drag to reorder), optional 360° and video → highlights, rules, safety → address with a draggable map pin → rooms, rent, deposit, beds free → food, utilities, amenities, nearby, live cost preview → Publish. Save & Exit at any step.
- Dashboard: listings with status, views, enquiries and requests; edit, pause/resume, update beds free; enquiry inbox; agreement requests (approve with extra terms, decline, sign); stats.

**Admins**

- Approve, reject (with a reason the owner sees), take down and verify listings; reports, review moderation, contact-form messages, users and stats. Owners are emailed on approval or rejection.

**Under the hood**

- Agreement state machine (`requested → approved → signed`, or `rejected` / `cancelled`), signatures with typed name + time + SHA-256 of the terms, atomic bed booking on the final signature. The PDF states: _"This is a digital record of agreed terms, not a registered rental deed."_
- Short-lived access tokens in memory + rotating, hashed refresh token in an httpOnly cookie; bcrypt; helmet; rate limits; input sanitising; strict CSP on the web app.
- MongoDB 2dsphere geo search with `$geoNear`; text search; one aggregation for filters, sorting and paging.
- OpenAPI reference at **`/api/docs`**.

| Search near NSEC                       | Map view                                | Listing: cost and commute                              |
| -------------------------------------- | --------------------------------------- | ------------------------------------------------------ |
| ![Search](docs/screenshots/search.png) | ![Map](docs/screenshots/search-map.png) | ![Cost and commute](docs/screenshots/cost-commute.png) |

| Owner wizard (step 4)                        | Agreement                                    | Admin                                |
| -------------------------------------------- | -------------------------------------------- | ------------------------------------ |
| ![Wizard](docs/screenshots/wizard-step4.png) | ![Agreement](docs/screenshots/agreement.png) | ![Admin](docs/screenshots/admin.png) |

More in [`docs/screenshots/`](docs/screenshots/) (mobile, Bengali, dashboards, Figure 7 page).

## Tech stack

| Layer    | Choice                                                                                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS 3, React Router 7, TanStack Query, React Hook Form + Zod, react-i18next (en, hi, bn), Leaflet + react-leaflet (OpenStreetMap), Pannellum |
| Backend  | Node.js 24, Express 4, TypeScript, Mongoose 9, Zod, helmet, express-rate-limit, multer + sharp, pdfkit, bcrypt, swagger-ui-express                                                |
| Data     | MongoDB Atlas (2dsphere), Cloudinary for images (local disk in development), Resend or SMTP for email (console in development)                                                    |
| Testing  | Vitest + React Testing Library, Supertest + mongodb-memory-server, Playwright (+ axe), Lighthouse                                                                                 |
| Tooling  | npm workspaces, ESLint, Prettier, Husky + lint-staged, GitHub Actions                                                                                                             |
| Hosting  | Vercel (web) + Render, Singapore (API) + MongoDB Atlas M0, Mumbai                                                                                                                 |

## Architecture

```mermaid
flowchart LR
  user([Browser: React SPA])
  subgraph Vercel
    spa[Static app<br/>apps/web/dist]
    rw{{vercel.json rewrites}}
  end
  subgraph Render[Render · Singapore]
    api[Express API<br/>/api/v1 · /api/docs · /uploads]
  end
  db[(MongoDB Atlas<br/>Mumbai)]
  cdn[(Cloudinary<br/>photos and 360°)]
  mail[[Resend / SMTP]]
  osm[(OpenStreetMap tiles)]
  yt[(YouTube / Vimeo<br/>on click)]
  shared[[packages/shared<br/>Zod schemas, types,<br/>cost and geo maths]]

  user -->|HTML, JS| spa
  user -->|/api/*, /uploads/*| rw --> api
  api --> db
  api -->|signed uploads| cdn
  api --> mail
  user -->|images| cdn
  user --> osm
  user -.-> yt
  shared -.-> spa
  shared -.-> api
```

The browser only talks to its own origin: Vercel rewrites `/api` and `/uploads` to Render, so the
refresh cookie is first-party and no CORS is needed in production.

```
apps/web/          React app (pages, features/wizard, components, hooks, i18n, e2e/)
apps/api/          Express API (routes, services, models, seed, docs/openapi.ts, test/)
packages/shared/   Zod schemas, constants, types, cost breakdown, geo and video helpers
docs/              report.pdf, screenshots/, lighthouse/
scripts/           Asset preparation and a local "production preview" server
```

Decisions and their reasons are recorded in [`DECISIONS.md`](DECISIONS.md).

## Local setup

Needs **Node.js 24** (`nvm use` reads `.nvmrc`). Nothing else: no accounts, no database install.

```bash
npm install
cp apps/api/.env.example apps/api/.env     # works as is for development
cp apps/web/.env.example apps/web/.env
npm run dev
```

- Web: http://localhost:5173 · API: http://localhost:4000/api/v1 · API docs: http://localhost:4000/api/docs
- With no `MONGODB_URI`, the API uses a local MongoDB on port 27017 if one is running, otherwise an **in-memory** MongoDB, and seeds sample data on every start.
- Photos are stored in `apps/api/uploads/`; emails are printed to the terminal and saved as `.eml` files in `apps/api/tmp/mail/` (verification and reset links are in there).
- Windows with Smart App Control: if the downloaded `mongod` is blocked, set `MONGOMS_SYSTEM_BINARY` to an allowed `mongod.exe` (see `apps/api/.env.example`); Playwright uses the installed Microsoft Edge.

| Script                                  | What it does                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run dev`                           | API (tsx watch) and web (Vite) together                                                  |
| `npm test`                              | Unit and API tests in all workspaces                                                     |
| `npm run e2e`                           | Playwright flows + axe accessibility checks (starts both servers itself)                 |
| `npm run lint` · `typecheck` · `format` | ESLint · TypeScript · Prettier                                                           |
| `npm run build`                         | Production build: `apps/api/dist` and `apps/web/dist`                                    |
| `npm run seed`                          | Seed the database in `MONGODB_URI` (needs `SEED_PASSWORD` outside development)           |
| `node scripts/serve-prod.mjs`           | Serve `apps/web/dist` like Vercel (headers, CSP, rewrites) on :4173, e.g. for Lighthouse |

### Test logins (local development only)

> **Local development only.** These accounts exist only in the in-memory/local database that
> `npm run dev` seeds, and `Nestville@123` is the built-in development password. They are not
> production logins.
>
> **Production** never uses this password: the seed refuses to run outside development unless
> `SEED_PASSWORD` is set, and every seeded account (the admin included) gets that password. Use a
> strong, unique value (for example 24+ random characters from a password manager), keep it out of
> the repository, and change the admin email and password after the first login. The production
> admin login is deliberately not documented here.

Password for every account below, locally: **`Nestville@123`**.

| Role   | Email                   | Notes                                                    |
| ------ | ----------------------- | -------------------------------------------------------- |
| Admin  | `admin@nestville.dev`   | Nestville Admin                                          |
| Owner  | `owner1@nestville.dev`  | Ananya Ghosh: Annapurna Girls PG (12 reviews) and others |
| Owner  | `owner2@nestville.dev`  | Subrata Das                                              |
| Owner  | `owner3@nestville.dev`  | Mitali Sen: has a listing waiting for approval           |
| Tenant | `tenant1@nestville.dev` | Priya Sharma: student at NSEC, signed and open requests  |
| Tenant | `tenant2@nestville.dev` | Rahul Verma: works in Sector V, an agreement to sign     |

The seed has 30 sample listings (27 live) around the 10 institutions, enquiries, agreements in
every state, reviews, a report and contact messages. Sample listings are marked "Sample listing".

## Environment variables

**API** (`apps/api/.env`, or the Render dashboard)

| Variable                                                                  | Production  | Notes                                                                                               |
| ------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                                | required    | `production` on Render                                                                              |
| `PORT`                                                                    | —           | Render sets it                                                                                      |
| `MONGODB_URI`                                                             | required    | Atlas connection string (`…/nestville`)                                                             |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`                                        | required    | ≥32 random characters each, different; `render.yaml` generates them                                 |
| `CLIENT_URL`                                                              | required    | Web origin(s), comma-separated, e.g. `https://nestville.vercel.app`; used for CORS and email links  |
| `AUTO_APPROVE`                                                            | recommended | `false` in production: new listings wait for an admin                                               |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`    | required    | Without them uploads go to Render's disk, which is wiped on every deploy                            |
| `MAIL_PROVIDER`                                                           | required    | `resend` or `smtp` (`console` only logs)                                                            |
| `MAIL_FROM`                                                               | required    | e.g. `Nestville <onboarding@resend.dev>` until you verify a domain                                  |
| `RESEND_API_KEY` or `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | one of them |                                                                                                     |
| `SEED_PASSWORD`                                                           | for seeding | Strong password for seeded accounts when seeding a non-development database (never the dev default) |
| `UPLOAD_DIR`, `MAIL_DIR`, `MONGOMS_SYSTEM_BINARY`                         | —           | Development only                                                                                    |

**Web** (`apps/web/.env`, or Vercel project settings)

| Variable                                    | Notes                                                                              |
| ------------------------------------------- | ---------------------------------------------------------------------------------- |
| `VITE_API_URL`                              | Keep `/api/v1` (Vite proxies in development; `vercel.json` rewrites in production) |
| `VITE_MAP_TILE_URL`, `VITE_MAP_ATTRIBUTION` | Optional: another tile server (add its host to the CSP in `vercel.json`)           |

## Deployment

1. **MongoDB Atlas**: free M0 cluster in Mumbai (`ap-south-1`); a database user; Network Access `0.0.0.0/0` (Render's free outbound IPs change); copy the `mongodb+srv://…/nestville` string.
2. **Cloudinary**: free account; copy cloud name, API key and secret.
3. **Resend**: API key (verify a domain later for your own sender address).
4. **Render**: New → Blueprint → this repo (uses `render.yaml`: Singapore, free plan, health check `/api/v1/health`). Fill in the variables marked `sync: false`. Note the service URL, e.g. `https://nestville-api.onrender.com`.
5. **Seed** once from your machine, if you want the demo data: `MONGODB_URI=… SEED_PASSWORD=… NODE_ENV=production npm run seed`, with a strong `SEED_PASSWORD` (never `Nestville@123`). Set both in your shell or a local `.env`, not in a committed file.
6. **Vercel**: New Project → this repo → Root Directory `apps/web` (settings come from `apps/web/vercel.json`). Before deploying, replace both `<RENDER_URL>` placeholders in `apps/web/vercel.json` with the Render URL (no trailing slash) and commit.
7. Set `CLIENT_URL` on Render to the Vercel URL and redeploy the API.
8. Smoke test: sign up, search near NSEC, open a listing, list a property, approve it as admin.

The free Render plan sleeps after 15 minutes idle; the first request can take up to a minute (the
web app shows a "waking up the server" notice).

## Quality

- Tests: shared 18, API 69, web 45 (`npm test`). Playwright: owner lists a property in 6 steps → admin approves → it appears in search; tenant signs up → searches near NSEC → messages the owner → requests an agreement → owner approves and signs → tenant signs → PDF downloads; axe (WCAG 2.1 AA) on 13 screens.
- Lighthouse, mobile, production build (median of 3 runs): **Home 94 / 100 / 100 / 100**, **Search 93 / 100 / 100 / 100** (performance / accessibility / best practices / SEO). Reports in [`docs/lighthouse/`](docs/lighthouse/).
- CI (GitHub Actions) runs lint, format check, typecheck, tests and build on every push and pull request.

## Team

- Sayak Pari
- Juhi Kumari
- Akash Kumar
- Guide: Dr. Priyajit Biswas, Department of Computer Science and Business Systems, NSEC

## To replace before launch

- `docs/screenshots/*.png` and `docs/lighthouse/` were captured while the seed still used legacy carousel photos of unknown licence (since removed; the seed now generates its own illustrations). Retake the screenshots.
- The seed's sample listings (`isSample: true`), dummy owner phone numbers and `@nestville.dev` accounts. Don't seed sample data into the production database, or delete it before launch.
- `apps/web/src/assets/listing/flat.jpg` is now a generated placeholder illustration (the original had a Getty Images watermark); `mess.jpg` and `pg.jpg` still come from the legacy project, so replace them with your own photos.
- `apps/web/public/nest.png` (favicon) and the hero/slider images come from the legacy project; confirm you have the right to use them.
- Hindi and Bengali strings are drafts; have a native speaker review them.
- Terms & Conditions and Privacy Policy (`apps/web/src/pages/LegalPage.tsx`) are plain-language drafts, not legal advice; have them reviewed.
- `MAIL_FROM` should use a domain you have verified with Resend.

## Future work

- Online rent and deposit payments (UPI) with receipts.
- Real-time chat and push or WhatsApp notifications.
- Route-based commute times (public transport data) instead of straight-line estimates.
- Owner and ID verification (e.g. DigiLocker) and admin user suspension.
- e-Stamp / registered rental agreements through a licensed provider.
- More cities and institutions, with an admin screen to add them.
- Room-level availability calendar and waiting lists.
- Progressive Web App (offline saved listings).

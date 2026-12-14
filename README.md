# Nestville

Broker-free accommodation finder for **students and working professionals** in Kolkata: find a
**mess, PG or flat** near your **college or office**, compare real monthly costs, rules, security
and commute, take a 360° tour, and sign a digital agreement with the owner.

Final-year B.Tech project (CSBS), Netaji Subhash Engineering College, Kolkata, 2024–25, by
**Sayak Pari, Juhi Kumari and Akash Kumar**, guided by **Dr. Priyajit Biswas**. This repository is
the full-stack rebuild of the original static frontend (kept for reference in `legacy-frontend/`).

> 🚧 Work in progress. This README grows with each phase. Features, screenshots, the architecture
> diagram, deployment steps and test logins are added as they land.

## Tech stack

| Layer    | Choice                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS 3, React Router 7, TanStack Query, React Hook Form + Zod, react-i18next (English, Hindi, Bengali) |
| Backend  | Node.js 24, Express 4, TypeScript, Mongoose 9                                                                                              |
| Database | MongoDB Atlas (2dsphere geo search)                                                                                                        |
| Tooling  | npm workspaces, ESLint, Prettier, Husky + lint-staged, Vitest, GitHub Actions                                                              |

## Repository layout

```
apps/web/          React frontend (ported from legacy-frontend)
apps/api/          Express API (/api/v1)
packages/shared/   Zod schemas, constants and types used by both apps
docs/              Project report, diagrams, screenshots
legacy-frontend/   Original 2024–25 frontend, read-only reference (not deployed)
```

## Local setup

Requires **Node.js 24** (`nvm use` reads `.nvmrc`) and a MongoDB (local, or a free Atlas cluster).

```bash
npm install
cp apps/api/.env.example apps/api/.env   # then fill in the values
cp apps/web/.env.example apps/web/.env
npm run dev          # API on http://localhost:4000, web on http://localhost:5173
```

| Script                               | What it does                                                            |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `npm run dev`                        | API (tsx watch) and web (Vite) together                                 |
| `npm test`                           | All unit and API tests                                                  |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript across the monorepo                                 |
| `npm run build`                      | Production build of the API (`apps/api/dist`) and web (`apps/web/dist`) |

## Team

- Sayak Pari
- Juhi Kumari
- Akash Kumar
- Guide: Dr. Priyajit Biswas, Department of Computer Science and Business Systems, NSEC

## To replace before launch

- `apps/api/src/seed/assets/carousel/carousel-*.jpg`: photos copied from the legacy carousel (`images *.jpg`), used **only** as dev sample data. Their origin and licence are unknown; don't use them on a public site.
- The seed's sample listings (`isSample: true`), dummy owner phone numbers and `@nestville.dev` accounts.
- `apps/web/src/assets/listing/flat.jpg` (Figure 7 "Flat" card, from `nestville (1).zip`) has a visible **gettyimages** watermark, so it is a licensed stock photo. Replace it (and check `mess.jpg` / `pg.jpg`) with your own photos or icons before going public.
- `apps/web/public/nest.png` (favicon) and the hero/slider images come from the legacy project; confirm you have the right to use them.

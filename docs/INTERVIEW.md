# Nestville: interview notes

Notes for explaining Nestville in an interview: the pitch, the parts most likely to be probed
(explained simply), design decisions, problems solved, likely questions with answers, and honest
limitations. Live demo and logins are in the [README](../README.md#live-demo).

> Be ready to open any file and explain it line by line. If you used tools (AI assistants,
> libraries, tutorials) say so plainly and explain what you decided and verified yourself.
> Interviewers care far more about understanding than about who typed each line.

## 30-second pitch

Students moving to a new city for college find rooms through brokers, scattered WhatsApp groups
and site visits, and only learn the real monthly cost (food, electricity, Wi-Fi, gate timings)
after moving in. Nestville lets them search for a PG, mess or flat **near their college** in
Kolkata or Hyderabad, compare the **all-in monthly cost**, rules and safety, message the owner and
sign a **digital rental agreement** with a PDF, without a broker. Owners list rooms through a
6-step wizard and manage enquiries and agreements on a dashboard; an admin approves listings.

It is a TypeScript MERN app: React + Vite on Vercel, Express + MongoDB Atlas on Render, Cloudinary
for photos, with ~140 automated tests.

## How a request flows

```
Browser ──> Vercel (static React app)
   │  /api/*  is rewritten by Vercel to ──> Render (Express API) ──> MongoDB Atlas
   │                                                  └──> Cloudinary (photos)
   └── images load straight from Cloudinary; map tiles from OpenStreetMap
```

The browser only ever talks to the Vercel domain. Because Vercel forwards `/api/*` to Render, the
login cookie is a **first-party** cookie and the app needs no cross-origin requests in production.

---

## The five things to be able to defend

### 1. Refresh-token rotation (how login stays secure)

**The problem.** A JWT access token proves who you are. If it lives long, a stolen token works for
a long time; if it is short, users get logged out constantly.

**What Nestville does.** Two tokens:

| Token         | Lifetime   | Where it lives                                                        | Used for                      |
| ------------- | ---------- | --------------------------------------------------------------------- | ----------------------------- |
| Access token  | 15 minutes | JavaScript **memory** only (not localStorage)                         | `Authorization: Bearer` header |
| Refresh token | 7 days     | **httpOnly, Secure, SameSite=Lax cookie**, path `/api/v1/auth` only   | Getting a new access token    |

- When the access token expires, the app calls `POST /auth/refresh`. The cookie goes along
  automatically; JavaScript can't read it (httpOnly), so an XSS bug can't steal it.
- **Rotation:** every refresh **replaces** the refresh token with a new one and deletes the old
  one (`issueSession(user, res, oldHash)` in `apps/api/src/routes/auth.ts`).
- **Reuse detection:** the server stores only a **hash** of each refresh token (SHA-256 with a
  secret), one per device, at most 5. If someone presents a well-formed token that isn't in
  the list, it has probably been stolen and already used, so the server **ends every session** for
  that user and they must log in again.
- On page load the app calls `/auth/refresh` once to restore the session (that's why a page
  refresh doesn't log you out even though the access token is only in memory).
- The client does "single-flight" refresh: if five requests hit a 401 at once, only one refresh
  call is made and the others wait for it (`refreshSession()` in `apps/web/src/lib/api.ts`).

**One-liner:** "Short-lived access token in memory, long-lived refresh token in an httpOnly cookie,
rotated on every use and stored hashed, with reuse detection that revokes all sessions."

### 2. `$geoNear` geo search (how "near my college" works)

**Storage.** Every listing and every college stores its location as GeoJSON:
`{ type: 'Point', coordinates: [longitude, latitude] }` (longitude first). A **2dsphere index**
lets MongoDB answer distance questions on a sphere (the Earth), not a flat grid.

**The query.** `apps/api/src/services/search.ts` builds one aggregation pipeline:

1. `$geoNear` must be the **first** stage. It takes the college's coordinates, a `maxDistance`
   (in metres), and a `query` with all the filters (live only, type, gender, rent range, food,
   amenities, safety…). MongoDB returns matching listings **sorted by distance** and writes the
   distance into a field (`distanceMeters`).
2. `$addFields` computes `distanceKm`, the lowest rent, and the **estimated all-in monthly cost**
   (rent + food + metered electricity + Wi-Fi + inverter + maintenance), using the same formula
   as the frontend (shared package), so the number on the card and the sort order always agree.
3. Budget filter, then sort (distance / cost / rent / rating / newest), then `$facet` returns one
   page of results **and** the total count in a single round trip.

Without a college (a typed place name) it uses a **text index** instead (`$text`), and quoted
phrases for multi-word places like "Salt Lake".

**Privacy detail:** public cards show coordinates snapped to about **300 m**, so the exact
building isn't revealed; the exact address unlocks only after the owner approves an agreement.

**One-liner:** "GeoJSON points with a 2dsphere index, and a `$geoNear` aggregation that filters,
measures distance, computes the all-in cost, sorts and paginates in one query."

### 3. The agreement and PDF flow

**A small state machine** (`apps/api/src/services/agreementFlow.ts`):

```
requested ──owner approves──> approved ──both sign──> signed
    │                            │
    └──owner rejects──> rejected  └──either cancels──> cancelled   (also from requested)
```

- One table, `RULES`, says which action is allowed **from which state** and **by whom**. Every
  route calls `assertCan(action, status, party)`, so a tenant can't approve their own request and
  nobody can sign a rejected agreement (409 with a clear message).
- Each API response includes `can: { approve, reject, sign, cancel, downloadPdf }`, so the UI
  shows only buttons that will work; the server still checks again.

**Signing.** You type your full name (it must match your account). The server builds a
**canonical JSON** of exactly what is being agreed (parties, rent, deposit, dates, terms) with a
fixed key order, then stores `SHA-256(canonical + name + time)`. If anyone later edits the terms
in the database, recomputing the hash no longer matches, so tampering is detectable. The agreement
stays `approved` after the first signature and becomes `signed` after the second.

**Booking the bed.** On the final signature the server decrements beds with one atomic
conditional update: "find this property **where** this sharing option still has `bedsAvailable
>= 1`, and `$inc` it by −1". If two tenants sign for the last bed at the same moment, only one
update matches; the other gets "No beds are free" instead of overbooking.

**The PDF** is generated on request with **pdfkit** (`services/agreementPdf.ts`): parties,
property, money, terms, both signatures with times and hashes, and the line _"This is a digital
record of agreed terms, not a registered rental deed."_ Only the two parties (or an admin) can
download it.

### 4. Zod validation (one schema, used twice)

- Every request body and query string is described once with **Zod** in `packages/shared`
  (e.g. `registerSchema`, `propertyDraftSchema`, `searchQuerySchema`).
- **The same schema** validates the form in React (via `react-hook-form` + `zodResolver`) and the
  request in Express (`parse(schema, req.body)`). Front and back can't disagree about the rules,
  and the TypeScript types come from the schemas (`z.infer`), so there's one source of truth.
- If parsing fails, the central error handler turns the `ZodError` into **422** with a list of
  `{ path, message }`; the frontend maps those back onto the matching form fields.
- Zod also **coerces and cleans**: query strings like `"5000"` become numbers, emails are
  trimmed and lower-cased, unknown keys are dropped.
- Defence in depth: a small middleware strips keys starting with `$` or containing `.` from all
  input, so user input can never become a MongoDB operator (NoSQL injection like
  `{ "email": { "$ne": null } }`).

**Why not express-validator?** Zod gives types and validation from one definition and runs in
the browser too.

### 5. The Content Security Policy (CSP)

A CSP is an HTTP header that tells the browser **where the page may load things from**. Even if
an attacker manages to inject a `<script>` (XSS), the browser refuses to run it. It's set in
`apps/web/vercel.json`:

| Directive                       | Value (simplified)                                               | Why                                               |
| ------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| `default-src`                   | `'self'`                                                         | Block everything not explicitly allowed           |
| `script-src`                    | `'self'`                                                         | Only our own bundled JS; no inline scripts, no CDNs |
| `img-src`                       | self, `data:`, `blob:`, Cloudinary, OpenStreetMap tiles, YouTube thumbnails | Photos, map tiles, video thumbnails |
| `connect-src`                   | `'self'`, Cloudinary                                             | API calls go to our own origin only (thanks to the rewrite) |
| `frame-src`                     | youtube-nocookie.com, player.vimeo.com                           | The video walk-through embed, nothing else        |
| `object-src` / `frame-ancestors`| `'none'`                                                         | No plugins; nobody can put Nestville in an iframe (clickjacking) |
| `base-uri`, `form-action`       | `'self'`                                                         | Stops injected `<base>`/forms redirecting users   |

`style-src` allows `'unsafe-inline'` because Leaflet and React set inline styles; styles can't run
code, so that is an accepted trade-off. Other headers alongside it: HSTS (always HTTPS),
`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (no camera or mic). The
API adds its own headers with **helmet**.

**One-liner:** "A strict allow-list CSP where scripts can only come from our own origin, so even a
successful injection can't execute; plus HSTS, frame blocking and helmet on the API."

---

## Other design decisions (one line each)

- **Monorepo with a shared package** (`packages/shared`): Zod schemas, types, the cost formula and
  geo maths are written once and used by both apps.
- **Same-origin API via Vercel rewrites:** first-party cookies, no CORS in production, one domain
  in the CSP.
- **Exact address hidden** until an agreement is approved; cards show a ~300 m approximate pin.
- **Images:** multer keeps uploads in memory, **sharp** fixes rotation, resizes and re-encodes
  photos to WebP (360° panoramas to JPEG), which also drops EXIF/GPS metadata, then a signed upload
  to **Cloudinary**; the DB stores only the URL and key.
- **Admin approval** for new listings in production (`AUTO_APPROVE=false`) to stop fake
  listings; the public **demo owner** is the one exception so visitors see their listing go live.
- **Demo accounts** are flagged in the database (`isDemo`), can't change their name, phone or
  password, have a listing cap, and are restored nightly by `npm run demo:reset`, which touches
  only data involving the demo accounts.
- **Free-tier cold starts:** Render sleeps after 15 idle minutes. The client shows "Waking up
  the server…" after 4 s, and if the proxy times out it polls `/health` and retries safe (GET)
  requests automatically instead of showing an error.
- **Rate limiting:** 20 auth attempts per 15 minutes per IP, contact form 5 per hour, enquiry
  messages 30 per 10 minutes per account.
- **TanStack Query** on the frontend for caching, loading and error states instead of hand-written
  `useEffect` fetching.

## Challenges solved

1. **Overbooking the last bed:** two final signatures at once could both take the last bed. Solved
   with a single atomic conditional `$inc` (see above), not "read, check, then write".
2. **One cost number everywhere:** the "all-in monthly cost" is shown on cards, sorted on in
   MongoDB and broken down on the listing page. The formula lives in the shared package and is
   mirrored as a MongoDB expression, with tests on both.
3. **Cookies across Vercel and Render:** separate domains would make the refresh cookie
   third-party (blocked by many browsers). Rewriting `/api` through Vercel keeps it first-party.
4. **Cold starts looking like errors:** solved with the wake-and-retry logic in `lib/api.ts`.
5. **Rate limits behind proxies:** behind Vercel and Render, `req.ip` can be a proxy's address,
   which would make the login limit shared by all users. `TRUST_PROXY` sets how many hops to
   trust, and `/health` echoes the IP the API sees, so it can be checked in production.
6. **A public demo without giving away the admin:** demo accounts have a public password, while
   the admin and sample accounts get a secret `SEED_PASSWORD`; demo accounts are locked down and
   reset nightly.

## 10 likely questions

**1. Why store the access token in memory and not localStorage?**
localStorage is readable by any JavaScript on the page, so one XSS bug leaks the token. Memory is
lost on reload, which is why there is a refresh token in an httpOnly cookie that JavaScript can't
read. CSRF is covered too: a `SameSite=Lax` cookie is not sent on a cross-site `POST`, so another
site can't trigger a refresh with it, and even if it could, CORS stops that site from reading the
new access token in the response. The cookie is also scoped to `/api/v1/auth` only.

**2. What happens if a refresh token is stolen?**
The thief can use it once. When the real user's browser next refreshes with the old (now rotated)
token, the server sees a valid-looking token that isn't stored, assumes theft, and **revokes all
sessions**. Both are logged out; the real user logs in again with their password.

**3. How does the "near my college" search work, and why a 2dsphere index?**
See section 2. A 2dsphere index understands distances on the Earth's surface; `$geoNear` uses it
to return listings within N km sorted by distance, with all filters applied in the same stage.

**4. Why MongoDB and not SQL for this?**
Listings are document-shaped (variable amenities, nearby places, multiple sharing options,
photos) and read far more than written. MongoDB's geo queries and aggregation fit search well.
Agreements are relational in spirit, so they reference users and properties by id and the
state machine enforces the rules a SQL schema would.

**5. How do you prevent two people from booking the same last bed?**
An atomic conditional update: `updateOne({ _id, occupancy: { $elemMatch: { sharing, bedsAvailable:
{ $gte: 1 } } } }, { $inc: { 'occupancy.$.bedsAvailable': -1 } })`. MongoDB applies it to one
document atomically, so only one of two concurrent requests can match.

**6. How is input validated, and how do you stop NoSQL injection?**
Zod schemas shared by client and server (section 4); failures return 422 with field errors. A
sanitiser middleware removes `$`-prefixed and dotted keys from all input before routes see it.

**7. How do image uploads work?**
`multer` (memory storage, size and type limits) → `sharp` (rotate, resize, re-encode to WebP,
which drops EXIF/GPS) → signed upload to Cloudinary (in development, the local disk). The listing stores
`{ url, key }`; deleting a listing deletes the images by key.

**8. How did you deploy it, and what does the free tier cost you?**
Vercel (frontend, with SPA rewrites so refreshing `/owner` doesn't 404, and `/api` proxied to
Render), Render (API, Blueprint in `render.yaml`, health check `/api/v1/health`), Atlas M0 (DB),
Cloudinary (images). Config comes only from environment variables, validated with Zod at startup.
The trade-off is the cold start, handled in the UI.

**9. How do you know it works? What did you test?**
Unit tests for the shared maths and schemas; API tests with Supertest against a real (in-memory
or throwaway) MongoDB for auth, search, listings, agreements, moderation and the seed; React
Testing Library tests for pages; Playwright end-to-end flows (owner lists → admin approves →
tenant finds it, messages, both sign, PDF downloads) with axe accessibility checks; Lighthouse;
GitHub Actions runs lint, typecheck, tests and build on every push.

**10. What would you change or add next?**
See "Known limitations" below: transactions for the signing step, real-time chat, payments,
verified owners, a proper email domain, and route-based commute times.

## Known limitations (say these before they're found)

- **Final signature isn't one transaction:** the bed is taken, then the agreement is saved. If the
  save failed in between, a bed count would be off by one. Fix: a MongoDB transaction (needs a
  replica set, which Atlas provides).
- **Emails are only logged** in production until a domain is verified with Resend, so password
  reset works only through the logs for now.
- **Commute times are estimates** from straight-line distance, not real routes.
- **Free hosting cold start:** up to a minute for the first request after idle time.
- **Sample data is clearly labelled** ("Sample listing"); the photos are generated illustrations.
- Hindi and Bengali translations are drafts awaiting a native speaker's review.

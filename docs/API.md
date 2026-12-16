# API reference

> Generated from `backend/openapi.json` by `scripts/openapi-to-md.mjs`. Do not edit by hand:
> change the route schemas in `backend/src/modules/*`, run `pnpm --filter backend openapi:export`,
> then `node scripts/openapi-to-md.mjs` and `pnpm format`.
> The live, interactive version is served by the API itself at `<API_URL>/docs` (JSON at `<API_URL>/docs/json`).
> The human-written contract between the frontend and the API is [API_CONTRACT.md](API_CONTRACT.md).

Base path: `/api/v1`. JSON everywhere. Timestamps are ISO-8601 UTC strings.

## Conventions

### Success and error envelopes

| Case             | Shape                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| Success          | `{ "data": ... }`. Lists may add `"meta": { "page", "pageSize", "total" }`                     |
| Error            | `{ "error": { "code": string, "message": string, "details"?: unknown, "requestId": string } }` |
| No content (204) | Empty body (logout)                                                                            |

Every response carries an `X-Request-Id` header. Quote it when reporting a problem: the same id is in the
server logs and in `error.requestId`.

### Error codes

| Code                     | HTTP | Meaning                                                              |
| ------------------------ | ---- | -------------------------------------------------------------------- |
| `VALIDATION_ERROR`       | 400  | Body, query or params failed validation. `details` lists the fields. |
| `UNAUTHENTICATED`        | 401  | No valid session (or wrong email or password on login).              |
| `FORBIDDEN`              | 403  | Signed in but not allowed (role, CSRF failure, origin not allowed).  |
| `NOT_FOUND`              | 404  | Unknown id or slug.                                                  |
| `CONFLICT`               | 409  | Duplicate, or the operation conflicts with existing data.            |
| `PAYLOAD_TOO_LARGE`      | 413  | Body over 1 MB, or an upload over 5 MB.                              |
| `UNSUPPORTED_MEDIA_TYPE` | 415  | Upload is not a JPEG, PNG, WebP or AVIF image (checked by content).  |
| `RATE_LIMITED`           | 429  | Too many requests. Honour the `Retry-After` header.                  |
| `INTERNAL`               | 500  | Unexpected error. Details are never exposed outside development.     |
| `UNAVAILABLE`            | 503  | A dependency (database, site settings) is not ready.                 |

### Authentication (admin only)

The public endpoints need no authentication. Everything under `/admin` uses cookies set by
`POST /admin/auth/login`; there are no API keys and no bearer tokens.

| Cookie     | Purpose                               | Lifetime                        | Scope                     |
| ---------- | ------------------------------------- | ------------------------------- | ------------------------- |
| `ska_at`   | Signed access token (JWT), `HttpOnly` | `ACCESS_TOKEN_TTL` (15 minutes) | whole API                 |
| `ska_rt`   | Rotating refresh token, `HttpOnly`    | `REFRESH_TOKEN_TTL_DAYS` (7)    | only `/api/v1/admin/auth` |
| `ska_csrf` | CSRF token, readable by the admin UI  | same as the refresh token       | whole API                 |

`SameSite=Lax` on all three; `Secure` when `COOKIE_SECURE=true` (required in production). Because the site and the
API live on different domains in production, the admin UI calls the API through a same-origin rewrite of
`/api/v1/*` on the site, which keeps the cookies first-party. See [ARCHITECTURE.md](ARCHITECTURE.md).

Flow: `login` sets the three cookies. When the access token expires, `POST /admin/auth/refresh` rotates the
refresh token and returns a fresh CSRF token. `logout` revokes the session. Presenting an already-used refresh token
revokes the whole token family (theft detection). Five failed logins lock the account for 15 minutes.

Roles: `OWNER` can do everything; `EDITOR` cannot read or change settings, manage users, read the audit log or
delete by email. Those endpoints are marked "OWNER only" below.

### CSRF

State-changing admin requests (anything other than GET, HEAD, OPTIONS) must send the value of the `ska_csrf`
cookie in an `x-csrf-token` header (double-submit). The token is also bound to the session server-side, so a
token from another session is rejected with 403 `FORBIDDEN`. `login`, `refresh` and `logout` additionally reject
a browser `Origin` that is not listed in `CORS_ORIGINS`.

### Rate limits

Counters are per client IP and kept in memory, so they reset when the API restarts and are per instance.

| Scope                                       | Limit                              |
| ------------------------------------------- | ---------------------------------- |
| Every route (global)                        | 100 requests per minute            |
| `POST /enquiries`, `POST /careers/interest` | 5 per hour                         |
| `POST /admin/auth/login`                    | 5 per 15 minutes, per IP and email |

Over the limit: 429 with code `RATE_LIMITED` and a `Retry-After` header (seconds).

### Idempotency

`POST /enquiries` accepts an optional `Idempotency-Key` header (8 to 128 characters). Repeating a key with the same
body within 24 hours returns the original 201 instead of creating a second enquiry, so a retry after a network
error never duplicates a lead. Reusing a key with a different body returns 409. The site sends a fresh UUID per
submission.

### Anti-spam (public forms)

Both public forms carry a hidden `website` field (honeypot, must be empty) and `startedAt` (epoch milliseconds
when the form rendered). A filled honeypot or a submission faster than 3 seconds gets the same 201 as a real one
and is silently discarded, so bots learn nothing.

### Caching

`GET /content`, `/categories`, `/categories/{slug}` and `/careers/openings` are served from an in-memory LRU
cache, cleared on any admin write. They send `Cache-Control: public, max-age=60, stale-while-revalidate=300`
and a weak `ETag`; send `If-None-Match` to get a 304. Form submissions send `Cache-Control: no-store`.

### CORS

Only origins in `CORS_ORIGINS` get CORS headers, with credentials allowed. Exposed headers:
`X-Request-Id`, `ETag`, `Retry-After`.

## Endpoint index

55 endpoints. "Auth" lists what a request must carry.

| Method | Path                                  | Summary                                                                              | Auth                                      |
| ------ | ------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------- |
| GET    | `/health`                             | Liveness                                                                             | none                                      |
| GET    | `/health/ready`                       | Readiness (checks the database)                                                      | none                                      |
| GET    | `/content`                            | All published content blocks and site settings                                       | none                                      |
| GET    | `/categories`                         | Published categories, ordered                                                        | none                                      |
| GET    | `/categories/{slug}`                  | One published category with its published items and media                            | none                                      |
| GET    | `/careers/openings`                   | Active job openings, newest first                                                    | none                                      |
| POST   | `/careers/interest`                   | Submit a careers interest form                                                       | none                                      |
| POST   | `/enquiries`                          | Submit the contact form                                                              | none                                      |
| POST   | `/admin/auth/login`                   | Sign in. Sets ska_at, ska_rt and ska_csrf cookies.                                   | none (sets cookies)                       |
| POST   | `/admin/auth/refresh`                 | Rotate the refresh token. Returns a fresh CSRF token (send it in x-csrf-token).      | refresh cookie + CSRF header              |
| POST   | `/admin/auth/logout`                  | Revoke the session and clear cookies.                                                | refresh cookie + CSRF header              |
| GET    | `/admin/me`                           | The signed-in admin                                                                  | session cookie                            |
| GET    | `/admin/content`                      | All editable content blocks, in contract order                                       | session cookie                            |
| GET    | `/admin/content/{key}`                | One content block                                                                    | session cookie                            |
| PUT    | `/admin/content/{key}`                | Replace a content block. The value type depends on the key; HTML is stripped.        | session cookie + CSRF header              |
| GET    | `/admin/categories`                   | All categories including unpublished, with galleries                                 | session cookie                            |
| POST   | `/admin/categories`                   | Create a category (appended to the end)                                              | session cookie + CSRF header              |
| GET    | `/admin/categories/{id}`              | One category (admin view)                                                            | session cookie                            |
| PATCH  | `/admin/categories/{id}`              | Update a category (name, description, iconKey, SEO, isPublished)                     | session cookie + CSRF header              |
| DELETE | `/admin/categories/{id}`              | Delete a category. 409 while it still has items.                                     | session cookie + CSRF header              |
| PUT    | `/admin/categories/order`             | Reorder all categories. ids must list every category once.                           | session cookie + CSRF header              |
| PUT    | `/admin/categories/{id}/media/order`  | Reorder a category gallery. The first image becomes the cover.                       | session cookie + CSRF header              |
| GET    | `/admin/items`                        | List items (paginated; filter by categoryId and published)                           | session cookie                            |
| POST   | `/admin/items`                        | Create an item (draft by default, appended to its category)                          | session cookie + CSRF header              |
| GET    | `/admin/items/{id}`                   | One item                                                                             | session cookie                            |
| PATCH  | `/admin/items/{id}`                   | Update an item                                                                       | session cookie + CSRF header              |
| DELETE | `/admin/items/{id}`                   | Delete an item and its photographs                                                   | session cookie + CSRF header              |
| PUT    | `/admin/items/order`                  | Reorder the items of one category. ids must list every item once.                    | session cookie + CSRF header              |
| POST   | `/admin/items/{id}/publish`           | Publish an item                                                                      | session cookie + CSRF header              |
| POST   | `/admin/items/{id}/unpublish`         | Unpublish an item                                                                    | session cookie + CSRF header              |
| PUT    | `/admin/items/{id}/media/order`       | Reorder an item gallery                                                              | session cookie + CSRF header              |
| POST   | `/admin/media`                        | Upload a photograph                                                                  | session cookie + CSRF header              |
| GET    | `/admin/media`                        | List media (paginated; filter by categoryId or itemId)                               | session cookie                            |
| GET    | `/admin/media/{id}`                   | One media asset                                                                      | session cookie                            |
| PATCH  | `/admin/media/{id}`                   | Update alt text                                                                      | session cookie + CSRF header              |
| DELETE | `/admin/media/{id}`                   | Delete a photograph (database row and stored files)                                  | session cookie + CSRF header              |
| GET    | `/admin/enquiries`                    | List enquiries, newest first (filter by status, search name/email with q)            | session cookie                            |
| GET    | `/admin/enquiries/export.csv`         | Export enquiries as CSV (formula-injection safe)                                     | session cookie                            |
| POST   | `/admin/enquiries/retry-email`        | Resend owner notifications that failed                                               | session cookie + CSRF header              |
| DELETE | `/admin/enquiries/by-email`           | Privacy request: delete all enquiries and career interests for an email. OWNER only. | session cookie + CSRF header + OWNER role |
| PATCH  | `/admin/enquiries/{id}`               | Change an enquiry's status                                                           | session cookie + CSRF header              |
| GET    | `/admin/careers/openings`             | All openings including inactive                                                      | session cookie                            |
| POST   | `/admin/careers/openings`             | Create an opening                                                                    | session cookie + CSRF header              |
| GET    | `/admin/careers/openings/{id}`        | One opening                                                                          | session cookie                            |
| PATCH  | `/admin/careers/openings/{id}`        | Update an opening                                                                    | session cookie + CSRF header              |
| DELETE | `/admin/careers/openings/{id}`        | Delete an opening (interests are kept, unlinked)                                     | session cookie + CSRF header              |
| GET    | `/admin/careers/interests`            | Careers interests, newest first                                                      | session cookie                            |
| GET    | `/admin/careers/interests/export.csv` | Export careers interests as CSV (formula-injection safe)                             | session cookie                            |
| GET    | `/admin/settings`                     | Site settings. OWNER only.                                                           | session cookie + OWNER role               |
| PUT    | `/admin/settings`                     | Replace site settings. OWNER only.                                                   | session cookie + CSRF header + OWNER role |
| POST   | `/admin/publish`                      | Publish: stamp the publish time, clear API caches, ask the frontend to revalidate    | session cookie + CSRF header              |
| GET    | `/admin/users`                        | List admin users. OWNER only.                                                        | session cookie + OWNER role               |
| POST   | `/admin/users`                        | Create an EDITOR with a password (min 12 chars, mixed). OWNER only.                  | session cookie + CSRF header + OWNER role |
| DELETE | `/admin/users/{id}`                   | Delete a user. Not yourself, not the last owner. OWNER only.                         | session cookie + CSRF header + OWNER role |
| GET    | `/admin/audit`                        | List audit log entries (newest first). OWNER only.                                   | session cookie + OWNER role               |

## Health

### GET /health

<a id="get-health"></a>

Liveness

Auth: none.

**Responses**

| Status | Body                         |
| ------ | ---------------------------- |
| 200    | `{ data: { status: "ok" } }` |

### GET /health/ready

<a id="get-health-ready"></a>

Readiness (checks the database)

Auth: none.

**Responses**

| Status | Body                                   |
| ------ | -------------------------------------- |
| 200    | `{ data: { status: "ok"; db: "ok" } }` |
| 503    | error envelope                         |

## Public

### GET /content

<a id="get-content"></a>

All published content blocks and site settings

Auth: none.

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                             |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { blocks: Record<string, unknown>; settings: { brandName: "SK AURUM"; companySuffix: string; phone: string; email: string; whatsappNumber: string; social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string }; analyticsEnabled: boolean }; publishedAt: string } }` |
| 503    | error envelope                                                                                                                                                                                                                                                                                                   |

### GET /categories

<a id="get-categories"></a>

Published categories, ordered

Auth: none.

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; slug: string; name: string; description: string; iconKey: "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle"; sortOrder: number; seoTitle: string; seoDescription: string; coverImage: { id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string } })[] }` |

### GET /categories/{slug}

<a id="get-categories-slug"></a>

One published category with its published items and media

Auth: none.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| slug | path | string | yes      | length 1 to 80 |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 200    | `{ data: { id: string; slug: string; name: string; description: string; iconKey: "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle"; sortOrder: number; seoTitle: string; seoDescription: string; coverImage: { id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string }; items: ({ id: string; slug: string; name: string; description: string; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string })[] })[]; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string })[] } }` |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### GET /careers/openings

<a id="get-careers-openings"></a>

Active job openings, newest first

Auth: none.

**Responses**

| Status | Body                                                                                                                  |
| ------ | --------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; title: string; location: string; type: string; description: string; createdAt: string })[] }` |

### POST /careers/interest

<a id="post-careers-interest"></a>

Submit a careers interest form

Honeypot or too-fast submissions get the same 201 and are discarded.

Auth: none.

**Request body** (`application/json`)

| Field        | Type    | Required | Notes                  |
| ------------ | ------- | -------- | ---------------------- |
| name         | string  | yes      | length 2 to 100        |
| email        | string  | yes      | email; length 0 to 254 |
| roleInterest | string  | yes      | length 2 to 120        |
| message      | string  | yes      | length 10 to 2000      |
| resumeUrl    | string  | no       | format uri             |
| openingId    | string  | no       | length 1 to 40         |
| website      | string  | yes      | length 0 to 500        |
| startedAt    | integer | yes      |                        |

**Responses**

| Status | Body                                           |
| ------ | ---------------------------------------------- |
| 201    | `{ data: { id: string; status: "received" } }` |
| 400    | error envelope                                 |
| 429    | error envelope                                 |

### POST /enquiries

<a id="post-enquiries"></a>

Submit the contact form

Honeypot or too-fast submissions get the same 201 and are discarded. A repeated Idempotency-Key within 24 hours replays the first response.

Auth: none.

**Parameters**

| Name            | In     | Type   | Required | Notes           |
| --------------- | ------ | ------ | -------- | --------------- |
| idempotency-key | header | string | no       | length 8 to 128 |

**Request body** (`application/json`)

| Field        | Type    | Required | Notes                  |
| ------------ | ------- | -------- | ---------------------- |
| name         | string  | yes      | length 2 to 100        |
| email        | string  | yes      | email; length 0 to 254 |
| phone        | string  | no       |                        |
| categorySlug | string  | no       | length 1 to 80         |
| message      | string  | yes      | length 10 to 2000      |
| consentAck   | boolean | yes      |                        |
| website      | string  | yes      | length 0 to 500        |
| startedAt    | integer | yes      |                        |

**Responses**

| Status | Body                                           |
| ------ | ---------------------------------------------- |
| 201    | `{ data: { id: string; status: "received" } }` |
| 400    | error envelope                                 |
| 409    | error envelope                                 |
| 429    | error envelope                                 |

## Admin: authentication

### POST /admin/auth/login

<a id="post-admin-auth-login"></a>

Sign in. Sets ska_at, ska_rt and ska_csrf cookies.

Auth: none (sets cookies).

**Request body** (`application/json`)

| Field    | Type   | Required | Notes                  |
| -------- | ------ | -------- | ---------------------- |
| email    | string | yes      | email; length 0 to 254 |
| password | string | yes      | length 1 to 128        |

**Responses**

| Status | Body                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { user: { id: string; email: string; role: "OWNER" \| "EDITOR" }; csrfToken: string } }` |
| 401    | error envelope                                                                                    |
| 403    | error envelope                                                                                    |
| 429    | error envelope                                                                                    |

### POST /admin/auth/refresh

<a id="post-admin-auth-refresh"></a>

Rotate the refresh token. Returns a fresh CSRF token (send it in x-csrf-token).

Auth: refresh cookie + CSRF header.

**Responses**

| Status | Body                              |
| ------ | --------------------------------- |
| 200    | `{ data: { csrfToken: string } }` |
| 401    | error envelope                    |
| 403    | error envelope                    |
| 429    | error envelope                    |

### POST /admin/auth/logout

<a id="post-admin-auth-logout"></a>

Revoke the session and clear cookies.

Auth: refresh cookie + CSRF header.

**Responses**

| Status | Body           |
| ------ | -------------- |
| 204    | (empty)        |
| 401    | error envelope |
| 403    | error envelope |
| 429    | error envelope |

### GET /admin/me

<a id="get-admin-me"></a>

The signed-in admin

Auth: session cookie.

**Responses**

| Status | Body                                                                 |
| ------ | -------------------------------------------------------------------- |
| 200    | `{ data: { id: string; email: string; role: "OWNER" \| "EDITOR" } }` |
| 401    | error envelope                                                       |

## Admin: content blocks

### GET /admin/content

<a id="get-admin-content"></a>

All editable content blocks, in contract order

Auth: session cookie.

**Responses**

| Status | Body                                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 200    | `{ data: ({ key: string; kind: "text" \| "markdown" \| "list" \| "steps" \| "date"; value: unknown; updatedBy: string; updatedAt: string })[] }` |
| 401    | error envelope                                                                                                                                   |

### GET /admin/content/{key}

<a id="get-admin-content-key"></a>

One content block

Auth: session cookie.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| key  | path | string | yes      | length 1 to 80 |

**Responses**

| Status | Body                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { key: string; kind: "text" \| "markdown" \| "list" \| "steps" \| "date"; value: unknown; updatedBy: string; updatedAt: string } }` |
| 401    | error envelope                                                                                                                               |
| 403    | error envelope                                                                                                                               |
| 404    | error envelope                                                                                                                               |

### PUT /admin/content/{key}

<a id="put-admin-content-key"></a>

Replace a content block. The value type depends on the key; HTML is stripped.

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| key  | path | string | yes      | length 1 to 80 |

**Request body** (`application/json`)

| Field | Type    | Required | Notes |
| ----- | ------- | -------- | ----- |
| value | unknown | yes      |       |

**Responses**

| Status | Body                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { key: string; kind: "text" \| "markdown" \| "list" \| "steps" \| "date"; value: unknown; updatedBy: string; updatedAt: string } }` |
| 400    | error envelope                                                                                                                               |
| 401    | error envelope                                                                                                                               |
| 403    | error envelope                                                                                                                               |
| 404    | error envelope                                                                                                                               |

## Admin: categories

### GET /admin/categories

<a id="get-admin-categories"></a>

All categories including unpublished, with galleries

Auth: session cookie.

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; slug: string; name: string; description: string; iconKey: "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle"; sortOrder: number; isPublished: boolean; seoTitle: string; seoDescription: string; itemCount: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

### POST /admin/categories

<a id="post-admin-categories"></a>

Create a category (appended to the end)

Auth: session cookie + CSRF header.

**Request body** (`application/json`)

| Field          | Type                                                                                                                                       | Required | Notes                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| name           | string                                                                                                                                     | yes      | length 2 to 80                                                                                                                                      |
| slug           | string                                                                                                                                     | no       | length 1 to 80                                                                                                                                      |
| description    | string                                                                                                                                     | yes      | length 1 to 500                                                                                                                                     |
| iconKey        | "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle" | yes      | one of `"home-appliances"`, `"beauty-personal-care"`, `"electronics"`, `"groceries-daily-essentials"`, `"kitchen-household"`, `"fashion-lifestyle"` |
| seoTitle       | string                                                                                                                                     | no       | length 0 to 70; nullable                                                                                                                            |
| seoDescription | string                                                                                                                                     | no       | length 0 to 200; nullable                                                                                                                           |
| isPublished    | boolean                                                                                                                                    | no       | default `true`                                                                                                                                      |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 201    | `{ data: { id: string; slug: string; name: string; description: string; iconKey: "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle"; sortOrder: number; isPublished: boolean; seoTitle: string; seoDescription: string; itemCount: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 409    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### GET /admin/categories/{id}

<a id="get-admin-categories-id"></a>

One category (admin view)

Auth: session cookie.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; slug: string; name: string; description: string; iconKey: "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle"; sortOrder: number; isPublished: boolean; seoTitle: string; seoDescription: string; itemCount: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### PATCH /admin/categories/{id}

<a id="patch-admin-categories-id"></a>

Update a category (name, description, iconKey, SEO, isPublished)

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field          | Type                                                                                                                                       | Required | Notes                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| name           | string                                                                                                                                     | no       | length 2 to 80                                                                                                                                      |
| description    | string                                                                                                                                     | no       | length 1 to 500                                                                                                                                     |
| iconKey        | "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle" | no       | one of `"home-appliances"`, `"beauty-personal-care"`, `"electronics"`, `"groceries-daily-essentials"`, `"kitchen-household"`, `"fashion-lifestyle"` |
| seoTitle       | string                                                                                                                                     | no       | length 0 to 70; nullable                                                                                                                            |
| seoDescription | string                                                                                                                                     | no       | length 0 to 200; nullable                                                                                                                           |
| isPublished    | boolean                                                                                                                                    | no       |                                                                                                                                                     |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; slug: string; name: string; description: string; iconKey: "home-appliances" \| "beauty-personal-care" \| "electronics" \| "groceries-daily-essentials" \| "kitchen-household" \| "fashion-lifestyle"; sortOrder: number; isPublished: boolean; seoTitle: string; seoDescription: string; itemCount: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### DELETE /admin/categories/{id}

<a id="delete-admin-categories-id"></a>

Delete a category. 409 while it still has items.

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                       |
| ------ | -------------------------- |
| 200    | `{ data: { id: string } }` |
| 401    | error envelope             |
| 403    | error envelope             |
| 404    | error envelope             |
| 409    | error envelope             |

### PUT /admin/categories/order

<a id="put-admin-categories-order"></a>

Reorder all categories. ids must list every category once.

Auth: session cookie + CSRF header.

**Request body** (`application/json`)

| Field | Type     | Required | Notes                                   |
| ----- | -------- | -------- | --------------------------------------- |
| ids   | string[] | yes      | at least 1 item(s); at most 200 item(s) |

**Responses**

| Status | Body                          |
| ------ | ----------------------------- |
| 200    | `{ data: { ids: string[] } }` |
| 400    | error envelope                |
| 401    | error envelope                |
| 403    | error envelope                |

### PUT /admin/categories/{id}/media/order

<a id="put-admin-categories-id-media-order"></a>

Reorder a category gallery. The first image becomes the cover.

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field | Type     | Required | Notes                                   |
| ----- | -------- | -------- | --------------------------------------- |
| ids   | string[] | yes      | at least 1 item(s); at most 200 item(s) |

**Responses**

| Status | Body                          |
| ------ | ----------------------------- |
| 200    | `{ data: { ids: string[] } }` |
| 400    | error envelope                |
| 401    | error envelope                |
| 403    | error envelope                |
| 404    | error envelope                |

## Admin: items

### GET /admin/items

<a id="get-admin-items"></a>

List items (paginated; filter by categoryId and published)

Auth: session cookie.

**Parameters**

| Name       | In    | Type              | Required | Notes                        |
| ---------- | ----- | ----------------- | -------- | ---------------------------- |
| page       | query | integer           | no       | min 1; default `1`           |
| pageSize   | query | integer           | no       | min 1; max 100; default `20` |
| categoryId | query | string            | no       | length 0 to 40               |
| published  | query | "true" \| "false" | no       | one of `"true"`, `"false"`   |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; categoryId: string; slug: string; name: string; description: string; isPublished: boolean; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### POST /admin/items

<a id="post-admin-items"></a>

Create an item (draft by default, appended to its category)

Auth: session cookie + CSRF header.

**Request body** (`application/json`)

| Field       | Type    | Required | Notes            |
| ----------- | ------- | -------- | ---------------- |
| categoryId  | string  | yes      | length 1 to 40   |
| name        | string  | yes      | length 2 to 120  |
| slug        | string  | no       | length 1 to 80   |
| description | string  | yes      | length 1 to 1000 |
| isPublished | boolean | no       | default `false`  |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 201    | `{ data: { id: string; categoryId: string; slug: string; name: string; description: string; isPublished: boolean; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 409    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |

### GET /admin/items/{id}

<a id="get-admin-items-id"></a>

One item

Auth: session cookie.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; categoryId: string; slug: string; name: string; description: string; isPublished: boolean; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |

### PATCH /admin/items/{id}

<a id="patch-admin-items-id"></a>

Update an item

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field       | Type    | Required | Notes            |
| ----------- | ------- | -------- | ---------------- |
| name        | string  | no       | length 2 to 120  |
| slug        | string  | no       | length 1 to 80   |
| description | string  | no       | length 1 to 1000 |
| isPublished | boolean | no       |                  |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; categoryId: string; slug: string; name: string; description: string; isPublished: boolean; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 409    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |

### DELETE /admin/items/{id}

<a id="delete-admin-items-id"></a>

Delete an item and its photographs

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                       |
| ------ | -------------------------- |
| 200    | `{ data: { id: string } }` |
| 401    | error envelope             |
| 403    | error envelope             |
| 404    | error envelope             |

### PUT /admin/items/order

<a id="put-admin-items-order"></a>

Reorder the items of one category. ids must list every item once.

Auth: session cookie + CSRF header.

**Request body** (`application/json`)

| Field      | Type     | Required | Notes                                   |
| ---------- | -------- | -------- | --------------------------------------- |
| categoryId | string   | yes      | length 1 to 40                          |
| ids        | string[] | yes      | at least 1 item(s); at most 500 item(s) |

**Responses**

| Status | Body                          |
| ------ | ----------------------------- |
| 200    | `{ data: { ids: string[] } }` |
| 400    | error envelope                |
| 401    | error envelope                |
| 403    | error envelope                |
| 404    | error envelope                |

### POST /admin/items/{id}/publish

<a id="post-admin-items-id-publish"></a>

Publish an item

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; categoryId: string; slug: string; name: string; description: string; isPublished: boolean; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |

### POST /admin/items/{id}/unpublish

<a id="post-admin-items-id-unpublish"></a>

Unpublish an item

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; categoryId: string; slug: string; name: string; description: string; isPublished: boolean; sortOrder: number; media: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; createdAt: string; updatedAt: string } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |
| 404    | error envelope                                                                                                                                                                                                                                                                                                                                                                                            |

### PUT /admin/items/{id}/media/order

<a id="put-admin-items-id-media-order"></a>

Reorder an item gallery

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field | Type     | Required | Notes                                   |
| ----- | -------- | -------- | --------------------------------------- |
| ids   | string[] | yes      | at least 1 item(s); at most 200 item(s) |

**Responses**

| Status | Body                          |
| ------ | ----------------------------- |
| 200    | `{ data: { ids: string[] } }` |
| 400    | error envelope                |
| 401    | error envelope                |
| 403    | error envelope                |
| 404    | error envelope                |

## Admin: media

### POST /admin/media

<a id="post-admin-media"></a>

Upload a photograph

multipart/form-data with a single `file` part (JPEG, PNG, WebP or AVIF, max 5 MB, checked by magic bytes), a required non-empty `alt` field and an optional `categoryId` or `itemId` to attach it to. The image is re-encoded to WebP with all metadata removed, capped at 2400px, with 640/1280/2400px variants and a blur placeholder.

Auth: session cookie + CSRF header.

**Request body** (`multipart/form-data`)

| Part       | Required | Notes                                                               |
| ---------- | -------- | ------------------------------------------------------------------- |
| file       | yes      | One JPEG, PNG, WebP or AVIF image, at most 5 MB, checked by content |
| alt        | yes      | Non-empty alternative text                                          |
| categoryId | no       | Attach to this category                                             |
| itemId     | no       | Attach to this item                                                 |

**Responses**

| Status | Body                                                                                                                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 201    | `{ data: { id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                             |
| 401    | error envelope                                                                                                                                                                                                             |
| 403    | error envelope                                                                                                                                                                                                             |
| 413    | error envelope                                                                                                                                                                                                             |
| 415    | error envelope                                                                                                                                                                                                             |
| 500    | error envelope                                                                                                                                                                                                             |

### GET /admin/media

<a id="get-admin-media"></a>

List media (paginated; filter by categoryId or itemId)

Auth: session cookie.

**Parameters**

| Name       | In    | Type    | Required | Notes                        |
| ---------- | ----- | ------- | -------- | ---------------------------- |
| page       | query | integer | no       | min 1; default `1`           |
| pageSize   | query | integer | no       | min 1; max 100; default `20` |
| categoryId | query | string  | no       | length 0 to 40               |
| itemId     | query | string  | no       | length 0 to 40               |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                    |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                          |
| 403    | error envelope                                                                                                                                                                                                                                                                          |

### GET /admin/media/{id}

<a id="get-admin-media-id"></a>

One media asset

Auth: session cookie.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                                                                                                                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string } }` |
| 401    | error envelope                                                                                                                                                                                                             |
| 403    | error envelope                                                                                                                                                                                                             |
| 404    | error envelope                                                                                                                                                                                                             |

### PATCH /admin/media/{id}

<a id="patch-admin-media-id"></a>

Update alt text

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field | Type   | Required | Notes           |
| ----- | ------ | -------- | --------------- |
| alt   | string | yes      | length 1 to 300 |

**Responses**

| Status | Body                                                                                                                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; url: string; alt: string; width: number; height: number; blurDataUrl: string; mimeType: string; bytes: number; variants: ({ width: number; height: number; url: string })[]; createdAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                             |
| 401    | error envelope                                                                                                                                                                                                             |
| 403    | error envelope                                                                                                                                                                                                             |
| 404    | error envelope                                                                                                                                                                                                             |

### DELETE /admin/media/{id}

<a id="delete-admin-media-id"></a>

Delete a photograph (database row and stored files)

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                       |
| ------ | -------------------------- |
| 200    | `{ data: { id: string } }` |
| 401    | error envelope             |
| 403    | error envelope             |
| 404    | error envelope             |

## Admin: enquiries

### GET /admin/enquiries

<a id="get-admin-enquiries"></a>

List enquiries, newest first (filter by status, search name/email with q)

Auth: session cookie.

**Parameters**

| Name     | In    | Type                                       | Required | Notes                                               |
| -------- | ----- | ------------------------------------------ | -------- | --------------------------------------------------- |
| page     | query | integer                                    | no       | min 1; default `1`                                  |
| pageSize | query | integer                                    | no       | min 1; max 100; default `20`                        |
| status   | query | "NEW" \| "READ" \| "REPLIED" \| "ARCHIVED" | no       | one of `"NEW"`, `"READ"`, `"REPLIED"`, `"ARCHIVED"` |
| q        | query | string                                     | no       | length 1 to 100                                     |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                                                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; name: string; email: string; phone: string; categoryId: string; categoryName: string; message: string; source: "FORM" \| "WHATSAPP_CLICK"; status: "NEW" \| "READ" \| "REPLIED" \| "ARCHIVED"; consentAck: boolean; emailFailed: boolean; emailAttempts: number; createdAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                                                                                                                                                                              |
| 403    | error envelope                                                                                                                                                                                                                                                                                                                                                              |

### GET /admin/enquiries/export.csv

<a id="get-admin-enquiries-export-csv"></a>

Export enquiries as CSV (formula-injection safe)

Auth: session cookie.

**Parameters**

| Name   | In    | Type                                       | Required | Notes                                               |
| ------ | ----- | ------------------------------------------ | -------- | --------------------------------------------------- |
| status | query | "NEW" \| "READ" \| "REPLIED" \| "ARCHIVED" | no       | one of `"NEW"`, `"READ"`, `"REPLIED"`, `"ARCHIVED"` |
| q      | query | string                                     | no       | length 1 to 100                                     |

**Responses**

| Status | Body           |
| ------ | -------------- |
| 200    | `string`       |
| 401    | error envelope |
| 403    | error envelope |

### POST /admin/enquiries/retry-email

<a id="post-admin-enquiries-retry-email"></a>

Resend owner notifications that failed

Auth: session cookie + CSRF header.

**Responses**

| Status | Body                                                                 |
| ------ | -------------------------------------------------------------------- |
| 200    | `{ data: { attempted: number; succeeded: number; failed: number } }` |
| 401    | error envelope                                                       |
| 403    | error envelope                                                       |

### DELETE /admin/enquiries/by-email

<a id="delete-admin-enquiries-by-email"></a>

Privacy request: delete all enquiries and career interests for an email. OWNER only.

Auth: session cookie + CSRF header + OWNER role.

**Request body** (`application/json`)

| Field | Type   | Required | Notes                  |
| ----- | ------ | -------- | ---------------------- |
| email | string | yes      | email; length 0 to 254 |

**Responses**

| Status | Body                                                                     |
| ------ | ------------------------------------------------------------------------ |
| 200    | `{ data: { enquiriesDeleted: number; careerInterestsDeleted: number } }` |
| 400    | error envelope                                                           |
| 401    | error envelope                                                           |
| 403    | error envelope                                                           |

### PATCH /admin/enquiries/{id}

<a id="patch-admin-enquiries-id"></a>

Change an enquiry's status

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field  | Type                                       | Required | Notes                                               |
| ------ | ------------------------------------------ | -------- | --------------------------------------------------- |
| status | "NEW" \| "READ" \| "REPLIED" \| "ARCHIVED" | yes      | one of `"NEW"`, `"READ"`, `"REPLIED"`, `"ARCHIVED"` |

**Responses**

| Status | Body                                                                                                                                                                                                                                                                                                           |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { id: string; name: string; email: string; phone: string; categoryId: string; categoryName: string; message: string; source: "FORM" \| "WHATSAPP_CLICK"; status: "NEW" \| "READ" \| "REPLIED" \| "ARCHIVED"; consentAck: boolean; emailFailed: boolean; emailAttempts: number; createdAt: string } }` |
| 400    | error envelope                                                                                                                                                                                                                                                                                                 |
| 401    | error envelope                                                                                                                                                                                                                                                                                                 |
| 403    | error envelope                                                                                                                                                                                                                                                                                                 |
| 404    | error envelope                                                                                                                                                                                                                                                                                                 |

## Admin: careers

### GET /admin/careers/openings

<a id="get-admin-careers-openings"></a>

All openings including inactive

Auth: session cookie.

**Parameters**

| Name     | In    | Type    | Required | Notes                        |
| -------- | ----- | ------- | -------- | ---------------------------- |
| page     | query | integer | no       | min 1; default `1`           |
| pageSize | query | integer | no       | min 1; max 100; default `20` |

**Responses**

| Status | Body                                                                                                                                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; title: string; location: string; type: string; description: string; createdAt: string; isActive: boolean; updatedAt: string; interestCount: number })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                                              |
| 403    | error envelope                                                                                                                                                                                                                              |

### POST /admin/careers/openings

<a id="post-admin-careers-openings"></a>

Create an opening

Auth: session cookie + CSRF header.

**Request body** (`application/json`)

| Field       | Type    | Required | Notes            |
| ----------- | ------- | -------- | ---------------- |
| title       | string  | yes      | length 2 to 120  |
| location    | string  | yes      | length 1 to 120  |
| type        | string  | yes      | length 1 to 60   |
| description | string  | yes      | length 1 to 4000 |
| isActive    | boolean | no       | default `true`   |

**Responses**

| Status | Body                                                                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 201    | `{ data: { id: string; title: string; location: string; type: string; description: string; createdAt: string; isActive: boolean; updatedAt: string; interestCount: number } }` |
| 400    | error envelope                                                                                                                                                                 |
| 401    | error envelope                                                                                                                                                                 |
| 403    | error envelope                                                                                                                                                                 |

### GET /admin/careers/openings/{id}

<a id="get-admin-careers-openings-id"></a>

One opening

Auth: session cookie.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                                                                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 200    | `{ data: { id: string; title: string; location: string; type: string; description: string; createdAt: string; isActive: boolean; updatedAt: string; interestCount: number } }` |
| 401    | error envelope                                                                                                                                                                 |
| 403    | error envelope                                                                                                                                                                 |
| 404    | error envelope                                                                                                                                                                 |

### PATCH /admin/careers/openings/{id}

<a id="patch-admin-careers-openings-id"></a>

Update an opening

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Request body** (`application/json`)

| Field       | Type    | Required | Notes            |
| ----------- | ------- | -------- | ---------------- |
| title       | string  | no       | length 2 to 120  |
| location    | string  | no       | length 1 to 120  |
| type        | string  | no       | length 1 to 60   |
| description | string  | no       | length 1 to 4000 |
| isActive    | boolean | no       |                  |

**Responses**

| Status | Body                                                                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 200    | `{ data: { id: string; title: string; location: string; type: string; description: string; createdAt: string; isActive: boolean; updatedAt: string; interestCount: number } }` |
| 400    | error envelope                                                                                                                                                                 |
| 401    | error envelope                                                                                                                                                                 |
| 403    | error envelope                                                                                                                                                                 |
| 404    | error envelope                                                                                                                                                                 |

### DELETE /admin/careers/openings/{id}

<a id="delete-admin-careers-openings-id"></a>

Delete an opening (interests are kept, unlinked)

Auth: session cookie + CSRF header.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                       |
| ------ | -------------------------- |
| 200    | `{ data: { id: string } }` |
| 401    | error envelope             |
| 403    | error envelope             |
| 404    | error envelope             |

### GET /admin/careers/interests

<a id="get-admin-careers-interests"></a>

Careers interests, newest first

Auth: session cookie.

**Parameters**

| Name     | In    | Type    | Required | Notes                        |
| -------- | ----- | ------- | -------- | ---------------------------- |
| page     | query | integer | no       | min 1; default `1`           |
| pageSize | query | integer | no       | min 1; max 100; default `20` |

**Responses**

| Status | Body                                                                                                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 200    | `{ data: ({ id: string; openingId: string; openingTitle: string; name: string; email: string; roleInterest: string; message: string; resumeUrl: string; createdAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                                             |
| 403    | error envelope                                                                                                                                                                                                                             |

### GET /admin/careers/interests/export.csv

<a id="get-admin-careers-interests-export-csv"></a>

Export careers interests as CSV (formula-injection safe)

Auth: session cookie.

**Responses**

| Status | Body           |
| ------ | -------------- |
| 200    | `string`       |
| 401    | error envelope |
| 403    | error envelope |

## Admin: settings

### GET /admin/settings

<a id="get-admin-settings"></a>

Site settings. OWNER only.

Auth: session cookie + OWNER role.

**Responses**

| Status | Body                                                                                                                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { brandName: "SK AURUM"; companySuffix: string; phone: string; email: string; whatsappNumber: string; social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string }; analyticsEnabled: boolean } }` |
| 401    | error envelope                                                                                                                                                                                                                               |
| 403    | error envelope                                                                                                                                                                                                                               |
| 404    | error envelope                                                                                                                                                                                                                               |

### PUT /admin/settings

<a id="put-admin-settings"></a>

Replace site settings. OWNER only.

Auth: session cookie + CSRF header + OWNER role.

**Request body** (`application/json`)

| Field            | Type         | Required | Notes                  |
| ---------------- | ------------ | -------- | ---------------------- |
| phone            | string       | yes      |                        |
| email            | string       | yes      | email; length 0 to 254 |
| whatsappNumber   | string       | yes      |                        |
| social           | object       | yes      |                        |
| social.instagram | "" \| string | yes      |                        |
| social.facebook  | "" \| string | yes      |                        |
| social.youtube   | "" \| string | yes      |                        |
| social.linkedin  | "" \| string | yes      |                        |
| social.x         | "" \| string | yes      |                        |
| companySuffix    | string       | yes      | length 0 to 40         |
| analyticsEnabled | boolean      | yes      |                        |

**Responses**

| Status | Body                                                                                                                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: { brandName: "SK AURUM"; companySuffix: string; phone: string; email: string; whatsappNumber: string; social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string }; analyticsEnabled: boolean } }` |
| 400    | error envelope                                                                                                                                                                                                                               |
| 401    | error envelope                                                                                                                                                                                                                               |
| 403    | error envelope                                                                                                                                                                                                                               |

## Admin: publish

### POST /admin/publish

<a id="post-admin-publish"></a>

Publish: stamp the publish time, clear API caches, ask the frontend to revalidate

A failed revalidation call is reported in the response (`revalidated: false`, `error`), not thrown.

Auth: session cookie + CSRF header.

**Responses**

| Status | Body                                                                      |
| ------ | ------------------------------------------------------------------------- |
| 200    | `{ data: { publishedAt: string; revalidated: boolean; error?: string } }` |
| 401    | error envelope                                                            |
| 403    | error envelope                                                            |
| 503    | error envelope                                                            |

## Admin: users

### GET /admin/users

<a id="get-admin-users"></a>

List admin users. OWNER only.

Auth: session cookie + OWNER role.

**Responses**

| Status | Body                                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; email: string; role: "OWNER" \| "EDITOR"; lastLoginAt: string; createdAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                            |
| 403    | error envelope                                                                                                                                                            |

### POST /admin/users

<a id="post-admin-users"></a>

Create an EDITOR with a password (min 12 chars, mixed). OWNER only.

Auth: session cookie + CSRF header + OWNER role.

**Request body** (`application/json`)

| Field    | Type   | Required | Notes                  |
| -------- | ------ | -------- | ---------------------- |
| email    | string | yes      | email; length 0 to 254 |
| password | string | yes      | length 1 to 128        |

**Responses**

| Status | Body                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------ |
| 201    | `{ data: { id: string; email: string; role: "OWNER" \| "EDITOR"; lastLoginAt: string; createdAt: string } }` |
| 400    | error envelope                                                                                               |
| 401    | error envelope                                                                                               |
| 403    | error envelope                                                                                               |
| 409    | error envelope                                                                                               |

### DELETE /admin/users/{id}

<a id="delete-admin-users-id"></a>

Delete a user. Not yourself, not the last owner. OWNER only.

Auth: session cookie + CSRF header + OWNER role.

**Parameters**

| Name | In   | Type   | Required | Notes          |
| ---- | ---- | ------ | -------- | -------------- |
| id   | path | string | yes      | length 1 to 40 |

**Responses**

| Status | Body                       |
| ------ | -------------------------- |
| 200    | `{ data: { id: string } }` |
| 401    | error envelope             |
| 403    | error envelope             |
| 404    | error envelope             |
| 409    | error envelope             |

## Admin: audit log

### GET /admin/audit

<a id="get-admin-audit"></a>

List audit log entries (newest first). OWNER only.

Auth: session cookie + OWNER role.

**Parameters**

| Name     | In    | Type    | Required | Notes                        |
| -------- | ----- | ------- | -------- | ---------------------------- |
| page     | query | integer | no       | min 1; default `1`           |
| pageSize | query | integer | no       | min 1; max 100; default `20` |
| entity   | query | string  | no       | length 0 to 60               |
| action   | query | string  | no       | length 0 to 80               |

**Responses**

| Status | Body                                                                                                                                                                                                             |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200    | `{ data: ({ id: string; actorId: string; actorEmail: string; action: string; entity: string; entityId: string; diff: unknown; createdAt: string })[]; meta: { page: number; pageSize: number; total: number } }` |
| 401    | error envelope                                                                                                                                                                                                   |
| 403    | error envelope                                                                                                                                                                                                   |

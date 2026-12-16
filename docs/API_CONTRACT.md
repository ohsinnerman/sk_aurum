# API contract (frontend <-> backend)

Owned by the advisor. Both packages build against this file. If either side needs a change, report it to the advisor instead of diverging.

Base URL: `${NEXT_PUBLIC_API_URL}/api/v1`. JSON everywhere. Timestamps are ISO-8601 UTC strings.

## Envelopes

- Success: `{ "data": ... }` (lists may add `"meta": { "page", "pageSize", "total" }`).
- Error: `{ "error": { "code": string, "message": string, "details"?: unknown, "requestId": string } }`.
- Error codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `PAYLOAD_TOO_LARGE` (413), `UNSUPPORTED_MEDIA_TYPE` (415), `RATE_LIMITED` (429), `INTERNAL` (500), `UNAVAILABLE` (503).

## Shared types

```ts
type IconKey =
  | "home-appliances"
  | "beauty-personal-care"
  | "electronics"
  | "groceries-daily-essentials"
  | "kitchen-household"
  | "fashion-lifestyle";

interface Media {
  id: string;
  url: string; // absolute URL
  alt: string; // always non-empty
  width: number;
  height: number;
  blurDataUrl: string | null;
}

interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconKey: IconKey;
  sortOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
  coverImage: Media | null; // first media item, null until photos are uploaded
}

interface ProductItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  media: Media[];
}

interface CategoryDetail extends CategorySummary {
  items: ProductItem[]; // published only, ordered
  media: Media[]; // category gallery, ordered
}

interface SiteSettings {
  brandName: "SK AURUM";
  companySuffix: string; // "" until incorporation
  phone: string; // "+91 9380658749"
  email: string;
  whatsappNumber: string; // digits only, "919380658749"
  social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string }; // "" = hidden
  analyticsEnabled: boolean;
}

interface CareerOpening {
  id: string;
  title: string;
  location: string;
  type: string;
  description: string;
  createdAt: string;
}
```

## Content block keys

`GET /content` returns `blocks` keyed by these strings. Values are strings (Markdown allowed) unless noted.

| Key                  | Value                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `home.hero.eyebrow`  | "WELCOME TO SK AURUM"                                                                                                    |
| `home.hero.headline` | "Quality Products for Every Lifestyle"                                                                                   |
| `home.hero.tagline`  | "Premium Quality. Affordable Prices."                                                                                    |
| `home.marquee`       | string[]: ["PREMIUM QUALITY","AFFORDABLE PRICES","TRUST","TRANSPARENCY","INNOVATION"]                                    |
| `about.body`         | approved About Us copy                                                                                                   |
| `vision`             | approved Vision copy                                                                                                     |
| `mission`            | approved Mission copy                                                                                                    |
| `whyChoose.items`    | string[] of the five approved values                                                                                     |
| `futurePlans.body`   | approved Future Plans copy                                                                                               |
| `futurePlans.steps`  | `{ title: string; body: string }[]`: e-commerce platform, expanded range, employment, nationwide reach (phrased as aims) |
| `closing.headline`   | "One Brand. Endless Possibilities."                                                                                      |
| `founder.bio`        | short neutral bio built only from brief facts                                                                            |
| `careers.intro`      | short intro; no invented roles                                                                                           |
| `careers.emptyState` | "Current openings will be announced here."                                                                               |
| `privacy.body`       | draft Markdown, flagged for legal review                                                                                 |
| `privacy.updatedAt`  | ISO date string                                                                                                          |

## Public endpoints

| Method | Path                | Response `data`                                                                            |
| ------ | ------------------- | ------------------------------------------------------------------------------------------ |
| GET    | `/health`           | `{ status: "ok" }`                                                                         |
| GET    | `/health/ready`     | `{ status: "ok", db: "ok" }`, or 503                                                       |
| GET    | `/content`          | `{ blocks: Record<string, unknown>, settings: SiteSettings, publishedAt: string \| null }` |
| GET    | `/categories`       | `CategorySummary[]` (published, ordered)                                                   |
| GET    | `/categories/:slug` | `CategoryDetail` or 404                                                                    |
| GET    | `/careers/openings` | `CareerOpening[]` (active)                                                                 |
| POST   | `/enquiries`        | 201 `{ id: string, status: "received" }`                                                   |
| POST   | `/careers/interest` | 201 `{ id: string, status: "received" }`                                                   |

### POST /enquiries body

```ts
{
  name: string;            // 2-100 chars
  email: string;           // valid email, max 254
  phone?: string;          // optional, 7-20 chars of digits, spaces, +, -, ()
  categorySlug?: string;   // optional, must be an existing slug
  message: string;         // 10-2000 chars
  consentAck: boolean;     // sender wants an acknowledgement email
  website: string;         // honeypot: must be "" or the request is silently accepted and discarded
  startedAt: number;       // epoch ms when the form was rendered; submissions faster than 3s are discarded the same way
}
```

Header `Idempotency-Key` (optional, 8-128 chars): a repeat key within 24h returns the original 201 response without creating a second enquiry.

### POST /careers/interest body

```ts
{ name: string; email: string; roleInterest: string /* 2-120 */; message: string /* 10-2000 */;
  resumeUrl?: string /* https URL */; openingId?: string; website: string; startedAt: number }
```

## Fallback content

`frontend/src/content/fallback.json` has exactly the shape
`{ content: <GET /content data>, categories: CategoryDetail[], openings: CareerOpening[] }`
and the backend seed loads the same copy, so the site looks identical with or without the API.

## Admin endpoints

Defined by the backend in Phase 6 under `/api/v1/admin/*` and documented in OpenAPI at `/docs`. The admin UI (Phase 7) reads that spec.

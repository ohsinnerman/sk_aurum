# Module convention

Every feature lives in `src/modules/<name>/` and is registered in `src/routes.ts` under `/api/v1`.
`health/` is the working template. Copy it.

```
<name>.schemas.ts     zod schemas: request params/query/body and response envelopes
<name>.repository.ts  the ONLY file that touches Prisma. createXRepository(prisma) returns plain functions
<name>.service.ts     business rules. createXService(deps) takes repositories, mailer, storage, clock. No HTTP types
<name>.routes.ts      FastifyPluginAsyncZod. Validates with schemas, calls the service, wraps with ok()/okList()
<name>.test.ts        integration tests via createTestApp() plus unit tests for the service
```

Rules

- Layering is routes -> service -> repository. No Prisma calls in routes or services.
- Build dependencies from the decorated instance (`app.prisma`, `app.mailer`, `app.storage`, `app.clock`,
  `app.env`). Never import a singleton, so tests can swap any of them.
- Throw `AppError` helpers from `lib/errors.ts` (`notFound()`, `conflict()`, ...). The error handler turns
  them into `{ error: { code, message, details?, requestId } }`. Do not build error bodies by hand.
- Success bodies are `{ data }` or `{ data, meta }` (`lib/envelope.ts`, `lib/pagination.ts`). Declare a
  `response` schema for every status so OpenAPI at `/docs` stays accurate and output is validated.
- Sanitise free text on the way in (`lib/sanitize.ts`): `sanitizeText` for plain fields,
  `sanitizeMarkdown` for admin Markdown. Hash IPs with `hashIp`, never store raw IPs.
- Per-route rate limits: spread `enquiryRateLimit()` / `loginRateLimit()` / `routeLimit(spec)` from
  `plugins/rate-limit.ts` into the route options.
- Tests: `createTestApp(overrides)` from `src/test-utils/app.ts` builds the app with `MemoryMailer`,
  `MemoryStorage` and a frozen clock (2026-01-15T10:00:00Z) and truncates all tables. Call it in
  `beforeEach` and `t.close()` in `afterEach`. Pass `prisma` stubs to simulate a database failure.

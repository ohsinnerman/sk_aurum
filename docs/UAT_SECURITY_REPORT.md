# UAT and security test report

**Date:** 18 December 2026
**Deployment tested:** `https://sk-aurum-web.skaurum1.workers.dev` (website) and `https://sk-aurum-api.skaurum1.workers.dev` (API), Cloudflare Workers, D1, R2
**Commit under test:** `main` as deployed on 18 December 2026; fixes from this round are in the commit that adds this report

## Summary

| Area                                                      | Where it ran           | Result                                                       |
| --------------------------------------------------------- | ---------------------- | ------------------------------------------------------------ |
| Backend unit, API and attack tests (Node)                 | local                  | 409 / 409 passed                                             |
| Same suite on the Workers build (fastify-lite)            | local                  | 403 passed, 6 skipped by design (Node-only features)         |
| Frontend unit and component tests                         | local                  | 220 / 220 passed                                             |
| Public browser tests, desktop and phone                   | local production build | 84 / 84 passed                                               |
| Admin browser tests (owner and editor, desktop and phone) | local API and database | 6 / 6 passed                                                 |
| Post-deploy smoke test (`scripts/smoke.sh`)               | **production**         | 19 / 19 passed                                               |
| Browser UAT, desktop and phone (`test:uat`)               | **production**         | 121 / 122 passed; the 1 failure was a real bug, now fixed    |
| Live attack run (`security:check`)                        | **production**         | 111 / 114 passed; the 3 failures are fixed, pending redeploy |

No critical problem was found. Nobody without a session could read or change anything, forged sessions were refused,
injection attempts were treated as plain data, and nothing internal (source, config, stack traces, API docs) is
exposed. One real bug and three hardening gaps were found and fixed (below).

## Findings and fixes

| #   | Severity | Finding                                                                                                                                                                                                                                                                                                                                                              | Fix                                                                                                                                                                                                                    | Status                      |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | Medium   | **Password in the address bar.** On a phone, tapping "Sign in" before the page's JavaScript had loaded submitted the login form the browser's own way, as `GET /admin/login?email=…&password=…`. The password then sits in browser history and Cloudflare's request logs. The public contact and careers forms had the same gap (name, e-mail and phone in the URL). | Every form now uses `method="post"`, and the login, contact and careers buttons stay disabled until the page is ready (`useHydrated`). Unit test pins both; the admin walk asserts the URL never carries the password. | Fixed, needs website deploy |
| 2   | Low      | The website did not send `Strict-Transport-Security`. Browsers already use HTTPS for every `*.dev` site (the domain is on their built-in HTTPS-only list), so this matters once a custom domain is attached.                                                                                                                                                         | Header added in `frontend/next.config.ts` (180 days, as the API).                                                                                                                                                      | Fixed, needs website deploy |
| 3   | Low      | The API answered plain HTTP (`http://…/api/v1/…`). Browsers never use it on `*.dev`, but scripts or other clients could send a password unencrypted.                                                                                                                                                                                                                 | The API Worker now redirects HTTP to HTTPS with a 308 (`backend/cloudflare/https-redirect.ts`, tested). `localhost` is exempt for development.                                                                         | Fixed, needs API deploy     |
| 4   | Low      | A leftover PostgreSQL `DATABASE_URL` in `backend/.env` made `db:migrate` silently create a folder named `postgresql:` and migrate nothing.                                                                                                                                                                                                                           | The CLIs now stop with a clear message (the old password is never printed).                                                                                                                                            | Fixed (local tooling only)  |

### Observations (no change made)

- **Rate limits work, per IP.** The login limit triggered on the 6th attempt for one account from a fixed IP. The limits
  are kept in each Worker instance's memory (see `SECURITY.md`, "Per-instance rate limits on Workers"), so an attacker
  spread across many addresses gets more attempts; the per-account lockout (5 failures, 15 minutes, stored in D1) still
  applies to the real accounts.
- **Admin traffic reaches the API through the website.** The admin panel calls `/api/v1/…` on the website, which
  forwards to the API, so the API may count all admin users against one address. With one or two people using the
  admin this stays well under the 100 requests per minute limit; revisit if many editors are added.
- **Audit log entries from this test.** The attack run tried about a dozen sign-ins with made-up e-mail addresses. They
  appear in **Admin → Audit** as "failed sign-in" on 18 December 2026. That is the expected trace of this test, and it
  shows failed sign-ins are recorded.
- **E-mail is log-only** (`MAIL_PROVIDER=console`) until the client has a domain; enquiries are saved, no notification
  e-mails are sent.

## What was tested

### Security (attacks), on production

- **Transport and headers:** HTTPS, HSTS, `nosniff`, framing blocked, no `X-Powered-By`, request IDs; website CSP with
  `frame-ancestors 'none'`, `object-src 'none'` and no third-party script hosts, on public and admin pages; admin pages
  `noindex`; `robots.txt` hides `/admin`.
- **CORS:** only the website's own origin is allowed; `evil.example`, `null`, look-alike prefixes and suffixes get
  nothing; credentialed reads from another origin are refused.
- **Access control:** all 15 admin read routes and 15 admin write routes refuse requests without a session (401),
  directly and through the website's proxy.
- **Forged sessions:** `alg=none` JWT, JWT signed with a guessed secret, garbage and empty tokens (as cookie and as
  Bearer header), forged refresh token, forged session with a made-up CSRF pair: all refused.
- **Login:** unknown account refused with a generic message and no cookie; SQL injection, operator objects
  (`{"$ne": null}`) and `__proto__` pollution refused; brute force limited.
- **Injection and malformed input:** SQL in path segments, `UNION SELECT`, path traversal, null bytes, 5,000-character
  slugs, SQL, operator objects and script tags in form fields, broken JSON, XML bodies, 2 MB bodies (413), unknown
  routes, `TRACE`: all refused with clean 4xx answers and no internal details.
- **Website:** reflected XSS through `?category=` and the 404 path not reflected; `/.env`, `/.git/config`,
  `wrangler.jsonc`, `package.json` and the Worker bundle not served; OpenAPI docs not public; the revalidation endpoint
  refuses missing and wrong secrets; no open redirect from the login page; `X-Forwarded-Host` cannot poison links.
- **Photo bucket:** cannot be listed or written anonymously; the website's private cache bucket is no longer public.

The repository's own attack suite (`backend/tests/security/security.test.ts`, about 30 tests, run on every commit)
additionally covers account lockout, CSRF on every write route, Editor-vs-Owner permissions on every route, upload
spoofing (fake images, SVG, polyglots), EXIF/GPS stripping, stored XSS, honeypot and timing traps, and resilience when
mail or storage fail.

### User acceptance, on production (desktop and phone)

- All 14 public pages load with one heading, a unique title, a canonical link and no browser errors, failed requests or
  broken images.
- Every internal link on every page resolves; outbound links are only phone, e-mail and HTTPS.
- Category pages show the live data from the API; the founder's phone, e-mail and WhatsApp links are correct; no
  "Private Limited" anywhere.
- Menu, product filter, gallery lightbox (with focus return), prefilled enquiry links, contact form validation and
  error states (submissions intercepted, nothing sent), privacy-policy draft notice, no horizontal scrolling at 360,
  768 and 1280 px, accessibility scan with no serious or critical violations, preloader behaviour.
- Footer "Admin sign-in" link; admin pages redirect to sign-in; a wrong login is refused politely and sets no cookie.

### Admin acceptance, on a local copy

Production admin was not signed into (no password was shared, and live content was not changed). On a local copy of
the same code and database schema:

- Owner: sign in, edit and save the hero tagline, upload a photograph (alt text required), publish, delete, log out.
- Owner opens all 10 admin pages without errors, on desktop and on a phone.
- Owner creates an Editor from the Users page; the Editor sees the 7 shared pages, is refused Settings, Users and Audit
  in the menu, on the page and by the API (403).
- Contact and careers forms store real submissions; the log-only mailer does not break them.

## Still to do by hand on production

1. Deploy the API and the website (fixes 1 to 3 go live), then re-run `pnpm security:check` from your own computer: all
   checks should pass.
2. Sign in as the owner, upload one photograph and check it appears on the site (first real write to R2).
3. Send one enquiry from `/contact` and find it in **Admin → Enquiries**; delete it afterwards if wanted.

## How to repeat

See [TESTING.md](TESTING.md), "Acceptance (UAT) and security checks against a deployment".

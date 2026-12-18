#!/usr/bin/env bash
# Post-deploy smoke test for SK AURUM.
#
#   SITE_URL=https://<site> API_URL=https://<api> scripts/smoke.sh
#   scripts/smoke.sh https://<site> https://<api>
#
# Read-only: it only issues GET requests, plus one unauthenticated POST to /api/revalidate that
# must be rejected. Exits non-zero if any check fails. Needs bash and curl.
set -u

SITE_URL="${1:-${SITE_URL:-}}"
API_URL="${2:-${API_URL:-}}"

if [ -z "$SITE_URL" ] || [ -z "$API_URL" ]; then
  echo "usage: SITE_URL=<site origin> API_URL=<api origin> $0   (or: $0 <site> <api>)" >&2
  exit 2
fi
SITE_URL="${SITE_URL%/}"
API_URL="${API_URL%/}"

CATEGORY_SLUGS="home-appliances beauty-personal-care electronics groceries-daily-essentials kitchen-household fashion-lifestyle"
# Generous: free-tier hosts can take a while to wake from sleep on the first request.
CURL_OPTS=(--silent --show-error --location --max-time 60)

pass=0
fail=0

ok() {
  pass=$((pass + 1))
  printf '  ok    %s\n' "$1"
}
bad() {
  fail=$((fail + 1))
  printf '  FAIL  %s\n' "$1" >&2
}

# status_of <method> <url>  -> prints the final HTTP status, or 000 when the request failed.
# The body is captured and dropped instead of written to /dev/null, which some Windows curl builds cannot open.
status_of() {
  local out
  out="$(curl "${CURL_OPTS[@]}" --write-out '\n%{http_code}' --request "$1" "$2" 2>/dev/null)" || true
  out="${out##*$'\n'}"
  printf '%s' "${out:-000}"
}

# expect_status <label> <expected> <method> <url>
expect_status() {
  local got
  got="$(status_of "$3" "$4")"
  if [ "$got" = "$2" ]; then ok "$1 -> $got"; else bad "$1 -> expected $2, got $got ($4)"; fi
}

# expect_body <label> <url> <fixed string that must appear in the body>
expect_body() {
  local body
  body="$(curl "${CURL_OPTS[@]}" --fail "$2" 2>/dev/null)" || {
    bad "$1 -> request failed ($2)"
    return
  }
  if printf '%s' "$body" | grep -qF -- "$3"; then ok "$1 contains $3"; else bad "$1 -> body does not contain $3 ($2)"; fi
}

echo "Site: $SITE_URL"
echo "API:  $API_URL"
echo

echo "API"
expect_body "GET /api/v1/health" "$API_URL/api/v1/health" '"status":"ok"'
expect_body "GET /api/v1/health/ready" "$API_URL/api/v1/health/ready" '"db":"ok"'
expect_body "GET /api/v1/content" "$API_URL/api/v1/content" '"blocks"'
expect_body "GET /api/v1/categories" "$API_URL/api/v1/categories" '"slug"'
for slug in $CATEGORY_SLUGS; do
  expect_status "GET /api/v1/categories/$slug" 200 GET "$API_URL/api/v1/categories/$slug"
done
expect_status "GET /api/v1/categories/not-a-category" 404 GET "$API_URL/api/v1/categories/not-a-category"

echo
echo "Site"
expect_status "GET /" 200 GET "$SITE_URL/"
expect_status "GET /sitemap.xml" 200 GET "$SITE_URL/sitemap.xml"
expect_status "GET /robots.txt" 200 GET "$SITE_URL/robots.txt"
expect_status "GET /products/home-appliances" 200 GET "$SITE_URL/products/home-appliances"
expect_status "GET /contact" 200 GET "$SITE_URL/contact"
expect_status "GET /admin/login" 200 GET "$SITE_URL/admin/login"
expect_status "POST /api/revalidate without secret is rejected" 401 POST "$SITE_URL/api/revalidate"

echo
echo "Admin proxy (site -> API rewrite)"
expect_body "GET $SITE_URL/api/v1/health" "$SITE_URL/api/v1/health" '"status":"ok"'

echo
echo "Passed: $pass   Failed: $fail"
if [ "$fail" -gt 0 ]; then
  echo "Smoke test FAILED" >&2
  exit 1
fi
echo "Smoke test passed"

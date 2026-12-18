/**
 * workers.dev and custom domains also answer plain HTTP. Browsers never use it for *.dev (the whole TLD is on the
 * HSTS preload list), but other clients could send a password in clear text. Send them to HTTPS instead.
 * Local development (wrangler dev on localhost) stays on HTTP.
 */
export function httpsRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.protocol !== "http:") return null;
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
    return null;
  url.protocol = "https:";
  // 308 keeps the method and body, so a POST is repeated as a POST (over HTTPS).
  return new Response(null, { status: 308, headers: { location: url.toString() } });
}

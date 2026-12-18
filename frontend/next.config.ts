import type { NextConfig } from "next";

type RemoteHost = { protocol: "http" | "https"; hostname: string; port?: string };

function hostOf(raw: string | undefined): RemoteHost | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return {
      protocol: u.protocol === "https:" ? "https" : "http",
      hostname: u.hostname,
      ...(u.port ? { port: u.port } : {}),
    };
  } catch {
    return null;
  }
}

const api = hostOf(process.env.NEXT_PUBLIC_API_URL);
/** Public origin of uploaded photos when they live outside the API (Cloudflare R2 bucket domain). Build-time. */
const media = hostOf(process.env.NEXT_PUBLIC_MEDIA_URL);

function originOf(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    return [new URL(raw).origin];
  } catch {
    return [];
  }
}

/**
 * Server-side API origin for the same-origin admin proxy. `API_URL` (server-only, optional) wins over NEXT_PUBLIC_API_URL.
 */
function adminProxyTarget(): string | null {
  const raw = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  return raw ? raw.replace(/\/$/, "") : null;
}

const proxyTarget = adminProxyTarget();

/** Origin (scheme and host) of the API, for img-src and connect-src. Empty when no API is configured. */
function apiOrigin(): string[] {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw) return [];
  try {
    return [new URL(raw).origin];
  } catch {
    return [];
  }
}

const isDev = process.env.NODE_ENV !== "production";
const IMAGE_HOSTS = [
  "https://res.cloudinary.com",
  ...apiOrigin(),
  ...originOf(process.env.NEXT_PUBLIC_MEDIA_URL),
];

function csp(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");
}

/**
 * CSP decisions (see docs/SECURITY.md).
 *
 * - Scripts: Next.js App Router emits inline bootstrap and flight-data scripts, and our pages are statically
 *   generated (ISR), so a per-request nonce is not available. We therefore allow 'unsafe-inline' for scripts and
 *   never 'unsafe-eval' in production (React needs eval only for dev tooling). JSON-LD blocks are
 *   `type="application/ld+json"` data, which CSP does not execute. The trade-off is documented rather than hidden: every
 *   other directive is locked down (no remote scripts, no framing, no plugins, same-origin forms).
 * - Styles: 'unsafe-inline' for styles only. Motion and Next set inline style attributes at runtime.
 * - Fonts: next/font self-hosts Cormorant Garamond and Inter, so font-src is 'self'.
 * - Images: self, data:/blob: (previews, the generated gallery plates), Cloudinary and the API host (local uploads).
 * - connect-src: the public forms post straight to the API origin; the admin panel only uses the same-origin proxy.
 */
const COMMON = {
  "default-src": ["'self'"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "font-src": ["'self'", "data:"],
  "manifest-src": ["'self'"],
  "worker-src": ["'self'", "blob:"],
};
const SCRIPT_SRC = ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])];

const publicCsp = csp({
  ...COMMON,
  "script-src": SCRIPT_SRC,
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", ...IMAGE_HOSTS],
  "connect-src": ["'self'", ...apiOrigin()],
});

const adminCsp = csp({
  ...COMMON,
  "script-src": SCRIPT_SRC,
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", ...IMAGE_HOSTS],
  "connect-src": ["'self'"],
});

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  /**
   * Development only. `next dev` refuses its scripts and live-reload socket to any host but localhost, so a site opened
   * through a tunnel (ngrok, Cloudflare Tunnel) or a LAN IP never hydrates. Tunnel domains are allowed by default; add
   * others (comma-separated hostnames, wildcards allowed) with DEV_ALLOWED_ORIGINS. Ignored by `next build`/`next start`.
   */
  allowedDevOrigins: [
    "*.ngrok-free.dev",
    "*.ngrok-free.app",
    "*.ngrok.app",
    "*.ngrok.io",
    "*.trycloudflare.com",
    ...(process.env.DEV_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  ],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      ...(api ? [api] : []),
      ...(media ? [media] : []),
    ],
  },
  /**
   * The admin panel calls the API through this same-origin rewrite. Admin auth uses SameSite=Lax cookies, which browsers do not
   * send on cross-site requests, and in production the site (Vercel) and the API live on different domains. Proxying
   * `/api/v1/*` through the site makes the cookies first-party. Only active when an API URL is configured.
   */
  async rewrites() {
    if (!proxyTarget) return [];
    return [{ source: "/api/v1/:path*", destination: `${proxyTarget}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // HTTPS only for 180 days (same as the API). Browsers ignore it on plain-HTTP responses, so local
          // development over http://localhost is unaffected.
          { key: "Strict-Transport-Security", value: "max-age=15552000; includeSubDomains" },
        ],
      },
      // Strict policy for the admin panel (own entry so the public one below does not also apply there).
      {
        source: "/admin/:path*",
        headers: [{ key: "Content-Security-Policy", value: adminCsp }],
      },
      {
        source: "/((?!admin(?:/|$)).*)",
        headers: [{ key: "Content-Security-Policy", value: publicCsp }],
      },
    ];
  },
};

export default nextConfig;

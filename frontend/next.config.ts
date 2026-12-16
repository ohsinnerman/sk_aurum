import type { NextConfig } from "next";

function apiHost(): { protocol: "http" | "https"; hostname: string; port?: string } | null {
  const raw = process.env.NEXT_PUBLIC_API_URL;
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

const api = apiHost();

/**
 * Server-side API origin for the same-origin admin proxy. `API_URL` (server-only, optional) wins over NEXT_PUBLIC_API_URL.
 */
function adminProxyTarget(): string | null {
  const raw = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  return raw ? raw.replace(/\/$/, "") : null;
}

const proxyTarget = adminProxyTarget();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }, ...(api ? [api] : [])],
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
        ],
      },
    ];
  },
};

export default nextConfig;

import type { MetadataRoute } from "next";
import { getCategories } from "@/lib/api-client";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 3600;

const STATIC_ROUTES = [
  "/",
  "/about",
  "/products",
  "/vision-mission",
  "/founder",
  "/careers",
  "/contact",
  "/privacy-policy",
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const categories = await getCategories();
  const routes = [...STATIC_ROUTES, ...categories.map((c) => `/products/${c.slug}`)];
  return routes.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path.startsWith("/products/") ? 0.7 : 0.8,
  }));
}

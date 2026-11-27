import { headers } from "next/headers";

/**
 * Production domains connected to this deployment.
 * Requests from any of these hosts will generate host-matched SEO URLs
 * in sitemap.xml and robots.txt.
 */
const ALLOWED_SEO_HOSTS = new Set([
  "bluebuff.in",
  "games.bluebuff.in",
]);

/**
 * Resolves the canonical base URL for the current request's host.
 * Falls back to NEXT_PUBLIC_SITE_URL (or https://games.bluebuff.in) when
 * called outside a request context or from an unrecognized host.
 */
export async function getRequestSiteUrl(): Promise<string> {
  const fallbackUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://games.bluebuff.in"
  ).replace(/\/+$/, "");

  try {
    const headersList = await headers();
    const rawHost =
      headersList.get("x-forwarded-host") || headersList.get("host");

    if (!rawHost) return fallbackUrl;

    const hostname = rawHost.split(",")[0].trim().split(":")[0].toLowerCase();

    if (ALLOWED_SEO_HOSTS.has(hostname)) {
      return `https://${hostname}`;
    }
  } catch {
    // Called outside of a request context (e.g., static build)
  }

  return fallbackUrl;
}

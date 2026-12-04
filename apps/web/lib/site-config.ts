/**
 * Switchr Global Site & Domain Configuration
 *
 * Single source of truth for:
 * - Primary canonical domain (currently https://switchrsite.xyz)
 * - Secondary / fallback domain (https://switchrx.vercel.app)
 * - www <-> non-www canonical host resolution
 * - Metadata base, canonicals, sitemap, robots, JSON-LD, and redirects
 *
 * How to switch back to the Vercel fallback domain (e.g., if .xyz is not renewed):
 * 1. Set NEXT_PUBLIC_SITE_URL=https://switchrx.vercel.app in Vercel / .env
 *    (or update DEFAULT_PRIMARY_SITE_URL below to DEFAULT_FALLBACK_SITE_URL).
 * 2. Redeploy. All canonical tags, sitemap.xml, robots.txt, Open Graph / Twitter
 *    URLs, JSON-LD schemas, and host redirects will update automatically.
 */

export const DEFAULT_PRIMARY_SITE_URL = "https://switchrsite.xyz";
export const DEFAULT_FALLBACK_SITE_URL = "https://switchrx.vercel.app";

export function normalizeSiteUrl(
  rawUrl: string | undefined,
  fallback: string = DEFAULT_PRIMARY_SITE_URL
): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    return fallback;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export const SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL,
  DEFAULT_PRIMARY_SITE_URL
);

export const FALLBACK_SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_FALLBACK_SITE_URL,
  DEFAULT_FALLBACK_SITE_URL
);

const parsedPrimaryUrl = new URL(SITE_URL);
const parsedFallbackUrl = new URL(FALLBACK_SITE_URL);

export const SITE_HOST = parsedPrimaryUrl.host;
export const SITE_HOSTNAME = parsedPrimaryUrl.hostname.toLowerCase();
export const FALLBACK_HOSTNAME = parsedFallbackUrl.hostname.toLowerCase();

export const CANONICAL_DOMAIN_REDIRECT_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_DOMAIN_REDIRECT !== "false" &&
  process.env.ENABLE_DOMAIN_REDIRECT !== "false";

function normalizeHostname(rawHost: string): string {
  const first = rawHost.split(",")[0]?.trim().toLowerCase() || "";
  if (!first) return "";

  if (first.startsWith("[")) {
    const endBracket = first.indexOf("]");
    return endBracket !== -1 ? first.slice(1, endBracket) : first;
  }

  return first.split(":")[0] || "";
}

function buildRedirectAliasHosts(): ReadonlySet<string> {
  const aliases = new Set<string>();

  // Keep www and non-www consistent around one canonical hostname
  if (!SITE_HOSTNAME.endsWith(".vercel.app") && !isLocalOrPreviewHost(SITE_HOSTNAME)) {
    if (SITE_HOSTNAME.startsWith("www.")) {
      aliases.add(SITE_HOSTNAME.slice(4));
    } else {
      aliases.add(`www.${SITE_HOSTNAME}`);
    }
  }

  // Redirect the secondary fallback domain to the active primary domain
  if (FALLBACK_HOSTNAME && FALLBACK_HOSTNAME !== SITE_HOSTNAME) {
    aliases.add(FALLBACK_HOSTNAME);
  }

  // Optional extra alias domains (comma-separated)
  const extraDomains =
    process.env.NEXT_PUBLIC_SECONDARY_DOMAINS ||
    process.env.SECONDARY_DOMAINS ||
    "";

  for (const entry of extraDomains.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(normalizeSiteUrl(trimmed));
      const host = parsed.hostname.toLowerCase();
      if (host && host !== SITE_HOSTNAME) {
        aliases.add(host);
      }
    } catch {
      const normalized = normalizeHostname(trimmed);
      if (normalized && normalized !== SITE_HOSTNAME) {
        aliases.add(normalized);
      }
    }
  }

  // Safety guarantee: the active primary hostname must never redirect to itself
  aliases.delete(SITE_HOSTNAME);

  return aliases;
}

export function isLocalOrPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  );
}

export const REDIRECT_ALIAS_HOSTS = buildRedirectAliasHosts();

export function isRedirectAliasHost(hostname: string): boolean {
  return REDIRECT_ALIAS_HOSTS.has(hostname.toLowerCase());
}

export function extractRequestHostname(
  headers: { get(name: string): string | null },
  fallbackHost?: string
): string {
  const rawHost =
    headers.get("x-forwarded-host") ||
    headers.get("host") ||
    fallbackHost ||
    "";
  return normalizeHostname(rawHost);
}

export function getCanonicalRedirectUrl(
  pathname: string,
  search: string = ""
): URL {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return new URL(`${cleanPath}${search}`, SITE_URL);
}

/**
 * Returns a fully-qualified canonical URL for any internal route.
 * Automatically handles leading slashes and prevents trailing slashes.
 *
 * Example:
 * getAbsoluteUrl("/about") -> "https://switchrsite.xyz/about"
 * getAbsoluteUrl("/")      -> "https://switchrsite.xyz"
 */
export function getAbsoluteUrl(path: string = "/"): string {
  if (!path || path === "/" || path === "") {
    return SITE_URL;
  }
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${cleanPath.replace(/\/+$/, "")}`;
}

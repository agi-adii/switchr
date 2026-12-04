import { NextResponse, type NextRequest } from "next/server";
import {
  CANONICAL_DOMAIN_REDIRECT_ENABLED,
  SITE_HOSTNAME,
  extractRequestHostname,
  getCanonicalRedirectUrl,
  isLocalOrPreviewHost,
  isRedirectAliasHost,
} from "@/lib/site-config";

export function proxy(request: NextRequest) {
  if (!CANONICAL_DOMAIN_REDIRECT_ENABLED) {
    return NextResponse.next();
  }

  const requestHostname = extractRequestHostname(
    request.headers,
    request.nextUrl.host
  );

  if (!requestHostname || isLocalOrPreviewHost(requestHostname)) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;

  if (requestHostname === SITE_HOSTNAME) {
    return NextResponse.next();
  }

  // Redirect configured secondary/alias hosts (e.g. switchrx.vercel.app, www.switchrsite.xyz)
  // to the active primary canonical domain while preserving path and query string.
  if (isRedirectAliasHost(requestHostname)) {
    const targetUrl = getCanonicalRedirectUrl(pathname, search);

    if (targetUrl.hostname.toLowerCase() === requestHostname) {
      return NextResponse.next();
    }

    return NextResponse.redirect(targetUrl, {
      status: 308,
      headers: {
        // 308 tells search engines to permanently canonicalize on the primary domain,
        // while max-age=3600 prevents browsers from caching the redirect indefinitely
        // if you switch back to the fallback domain after 1 year.
        "Cache-Control": "public, max-age=3600, must-revalidate",
      },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|\\.well-known/).*)",
  ],
};

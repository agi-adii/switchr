import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production",
  // Only small files are stored up front. The video, AI and PDF engines are large
  // (over 120 MB together), so app/sw.ts stores each one the first time it is used.
  globPublicPatterns: ["*.{png,svg,ico}"],
});

/** Old addresses of tools that were merged into one page. */
const MERGED_TOOLS: { source: string; query?: Record<string, string>; destination: string }[] = [
  { source: "/pdf-tools", query: { tab: "protect|protect-pdf" }, destination: "/convert/protect-pdf" },
  { source: "/pdf-tools", query: { tab: "unlock|unlock-pdf" }, destination: "/convert/unlock-pdf" },
  { source: "/pdf-tools", query: { tab: "text|text-to-pdf" }, destination: "/convert/text-to-pdf" },
  { source: "/compress", query: { tab: "pdf" }, destination: "/convert/compress-pdf" },
  { source: "/compress", query: { type: "pdf" }, destination: "/convert/compress-pdf" },
  { source: "/tools/archive", query: { tab: "extract" }, destination: "/convert/extract-zip" },
  { source: "/tools/archive", destination: "/convert/create-zip" },
  { source: "/account", destination: "/history" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  turbopack: {
    resolveAlias: {
      canvas: "./lib/empty-module.js",
      ws: "./lib/empty-module.js",
    },
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
      ws: false,
      "@aws-sdk/credential-provider-web-identity": false,
    };
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
  async redirects() {
    return MERGED_TOOLS.map(({ source, query, destination }) => ({
      source,
      destination,
      permanent: true,
      ...(query && {
        has: Object.entries(query).map(([key, value]) => ({ type: "query" as const, key, value })),
      }),
    }));
  },
  async headers() {
    return [
      {
        source: "/api/og(.*)",
        headers: [
          {
            key: "Cross-Origin-Resource-Policy",
            value: "cross-origin",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/(opengraph-image|icon\\.png|apple-icon\\.png|logo\\.svg|favicon\\.ico|llms\\.txt|llms-full\\.txt)",
        headers: [
          {
            key: "Cross-Origin-Resource-Policy",
            value: "cross-origin",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "credentialless",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);

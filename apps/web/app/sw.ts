/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheableResponsePlugin, CacheFirst, ExpirationPlugin, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      // Conversion engines: kept after first use, so a tool you have used works offline.
      // Change the cache name when an engine is upgraded.
      matcher: ({ sameOrigin, url }) =>
        sameOrigin && /^\/(ffmpeg|models|qpdf)\/|^\/pdf\.worker\.min\.js$/.test(url.pathname),
      handler: new CacheFirst({
        cacheName: "engines-v1",
        plugins: [
          new CacheableResponsePlugin({ statuses: [200] }),
          new ExpirationPlugin({ maxEntries: 12, purgeOnQuotaError: true }),
        ],
      }),
    },
    {
      // Files shared by QR code expire after 15 minutes, so never keep a copy.
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/api/transfer"),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();

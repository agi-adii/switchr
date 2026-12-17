export const TRANSFER_TTL_SECONDS = 900; // 15 minutes
export const MAX_TRANSFER_BYTES = 25 * 1024 * 1024; // 25 MB

// 1.2 MB raw -> 1.6 MB base64 (safely under Vercel Runtime Cache's 2 MB per-item limit)
export const CACHE_CHUNK_BYTES = 1_200_000;
export const SUBCHUNKS_PER_UPLOAD_CHUNK = 3;

// 3.6 MB (~3.43 MiB) raw binary per HTTP request (safely under Vercel's 4.5 MB Function payload limit)
export const UPLOAD_CHUNK_BYTES = CACHE_CHUNK_BYTES * SUBCHUNKS_PER_UPLOAD_CHUNK;

export const MAX_CACHE_CHUNKS = 32;
export const MAX_UPLOAD_CHUNKS = 12;

export function isValidTransferId(id: string): boolean {
  return /^[a-f0-9]{24,32}$/.test(id);
}

export function sanitizeFileName(name: string): string {
  const base = (name || "")
    .replace(/[/\\]/g, "_")
    .replace(/[\x00-\x1f\x7f"<>:|?*]/g, "")
    .trim()
    .slice(0, 180);
  return base || "switchr-file.bin";
}

import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { getCache } from "@vercel/functions";
import {
  CACHE_CHUNK_BYTES,
  MAX_CACHE_CHUNKS,
  MAX_TRANSFER_BYTES,
  MAX_UPLOAD_CHUNKS,
  SUBCHUNKS_PER_UPLOAD_CHUNK,
  TRANSFER_TTL_SECONDS,
  UPLOAD_CHUNK_BYTES,
  isValidTransferId,
  sanitizeFileName,
} from "@/lib/transfer-constants";

export {
  CACHE_CHUNK_BYTES,
  MAX_CACHE_CHUNKS,
  MAX_TRANSFER_BYTES,
  MAX_UPLOAD_CHUNKS,
  SUBCHUNKS_PER_UPLOAD_CHUNK,
  TRANSFER_TTL_SECONDS,
  UPLOAD_CHUNK_BYTES,
  isValidTransferId,
  sanitizeFileName,
};

// Backward-compatible aliases
export const MAX_CHUNK_BYTES = UPLOAD_CHUNK_BYTES;
export const MAX_CHUNKS = MAX_CACHE_CHUNKS;

export interface TransferMeta {
  id: string;
  fileName: string;
  mimeType: string;
  totalSize: number;
  totalChunks: number;
  createdAt: number;
  expiresAt: number;
  status?: "uploading" | "ready";
}

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  zip: "application/zip",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  aac: "audio/aac",
  flac: "audio/flac",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  html: "text/html; charset=utf-8",
};

const INLINE_PREVIEWABLE_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function inferMimeType(fileName: string, provided?: string): string {
  const cleanProvided = (provided || "").split(";")[0].trim().toLowerCase();
  if (cleanProvided && cleanProvided !== "application/octet-stream") {
    return provided!.trim();
  }
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  return MIME_BY_EXT[ext] || "application/octet-stream";
}

export function isInlinePreviewableMime(mimeType: string): boolean {
  const base = (mimeType || "").split(";")[0].trim().toLowerCase();
  return INLINE_PREVIEWABLE_MIMES.has(base);
}

export function detectLocalLanOrigin(host: string, protocol: string): string | null {
  const cleanHost = (host || "").trim();
  if (!cleanHost) return null;

  const [hostname, port] = cleanHost.split(":");
  const lowerHost = (hostname || "").toLowerCase();
  if (lowerHost !== "localhost" && lowerHost !== "127.0.0.1") {
    return null;
  }

  const nets = os.networkInterfaces();
  const candidates: string[] = [];

  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const addr of entries) {
      if (addr.family === "IPv4" && !addr.internal && addr.address) {
        candidates.push(addr.address);
      }
    }
  }

  if (candidates.length === 0) return null;

  const isPrivateLan = (ip: string) => {
    if (ip.startsWith("192.168.") || ip.startsWith("10.")) return true;
    if (ip.startsWith("172.")) {
      const second = parseInt(ip.split(".")[1] || "0", 10);
      return second >= 16 && second <= 31;
    }
    return false;
  };

  const preferredIp = candidates.find(isPrivateLan) || candidates[0];
  const proto = protocol === "https" ? "https" : "http";
  return port ? `${proto}://${preferredIp}:${port}` : `${proto}://${preferredIp}`;
}

function shouldUseVercelRuntimeCache(): boolean {
  return Boolean(process.env.VERCEL);
}

function getLocalTransferDir(id: string): string {
  return path.join(os.tmpdir(), "switchr-qr-transfers", id);
}

function getRuntimeCache() {
  return getCache({ namespace: "switchr-qr" });
}

export async function saveTransferChunk(
  id: string,
  index: number,
  bytes: Uint8Array
): Promise<void> {
  if (!isValidTransferId(id)) {
    throw new Error("Invalid transfer id");
  }

  if (shouldUseVercelRuntimeCache()) {
    const cache = getRuntimeCache();
    await cache.set(`chunk:${id}:${index}`, Buffer.from(bytes).toString("base64"), {
      ttl: TRANSFER_TTL_SECONDS,
      name: "qr-transfer-chunk",
    });
    return;
  }

  const dir = getLocalTransferDir(id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `chunk-${index}.bin`), bytes);
}

export async function saveTransferUploadChunk(
  id: string,
  uploadChunkIndex: number,
  chunkBytes: Uint8Array
): Promise<number> {
  if (!isValidTransferId(id)) {
    throw new Error("Invalid transfer id");
  }

  const writes: Array<Promise<void>> = [];
  const baseCacheIndex = uploadChunkIndex * SUBCHUNKS_PER_UPLOAD_CHUNK;

  for (let k = 0; k < SUBCHUNKS_PER_UPLOAD_CHUNK; k++) {
    const offset = k * CACHE_CHUNK_BYTES;
    if (offset >= chunkBytes.byteLength) break;
    const end = Math.min(chunkBytes.byteLength, offset + CACHE_CHUNK_BYTES);
    const slice = chunkBytes.subarray(offset, end);
    writes.push(saveTransferChunk(id, baseCacheIndex + k, slice));
  }

  await Promise.all(writes);
  return writes.length;
}

export async function getTransferChunk(
  id: string,
  index: number
): Promise<Uint8Array | null> {
  if (!isValidTransferId(id)) return null;

  if (shouldUseVercelRuntimeCache()) {
    const cache = getRuntimeCache();
    const encoded = await cache.get(`chunk:${id}:${index}`);
    if (typeof encoded !== "string" || !encoded) return null;
    return new Uint8Array(Buffer.from(encoded, "base64"));
  }

  try {
    const data = await fs.readFile(path.join(getLocalTransferDir(id), `chunk-${index}.bin`));
    return new Uint8Array(data);
  } catch {
    return null;
  }
}

export async function saveTransferMeta(meta: TransferMeta): Promise<void> {
  if (!isValidTransferId(meta.id)) {
    throw new Error("Invalid transfer id");
  }

  if (shouldUseVercelRuntimeCache()) {
    const cache = getRuntimeCache();
    await cache.set(`meta:${meta.id}`, meta, {
      ttl: TRANSFER_TTL_SECONDS,
      name: "qr-transfer-meta",
    });
    return;
  }

  const dir = getLocalTransferDir(meta.id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta), "utf8");
}

export async function getTransferMeta(id: string): Promise<TransferMeta | null> {
  if (!isValidTransferId(id)) return null;

  if (shouldUseVercelRuntimeCache()) {
    const cache = getRuntimeCache();
    const raw = (await cache.get(`meta:${id}`)) as TransferMeta | null;
    if (!raw || typeof raw !== "object") return null;
    if (Date.now() > raw.expiresAt) return null;
    return raw;
  }

  const dir = getLocalTransferDir(id);
  try {
    const text = await fs.readFile(path.join(dir, "meta.json"), "utf8");
    const meta = JSON.parse(text) as TransferMeta;
    if (!meta || Date.now() > meta.expiresAt) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      return null;
    }
    return meta;
  } catch {
    return null;
  }
}

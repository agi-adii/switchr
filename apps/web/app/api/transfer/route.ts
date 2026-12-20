import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  CACHE_CHUNK_BYTES,
  detectLocalLanOrigin,
  getTransferMeta,
  inferMimeType,
  isValidTransferId,
  MAX_CACHE_CHUNKS,
  MAX_CHUNKS,
  MAX_TRANSFER_BYTES,
  MAX_UPLOAD_CHUNKS,
  sanitizeFileName,
  saveTransferChunk,
  saveTransferMeta,
  saveTransferUploadChunk,
  TRANSFER_TTL_SECONDS,
  UPLOAD_CHUNK_BYTES,
} from "@/lib/transfer-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function buildTransferUrls(request: NextRequest, id: string, safeName: string) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const rawHost = forwardedHost || request.headers.get("host") || request.nextUrl.host;
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const protocol =
    (forwardedProto ? forwardedProto.split(",")[0].trim() : "") ||
    request.nextUrl.protocol.replace(/:$/, "") ||
    "https";

  const lanOrigin = detectLocalLanOrigin(rawHost, protocol);
  const isLocalLan = Boolean(lanOrigin);
  const origin = lanOrigin || `${protocol}://${rawHost}`;
  const downloadUrl = `${origin}/api/transfer/${id}/${encodeURIComponent(safeName)}`;

  return {
    origin,
    isLocalLan,
    downloadUrl,
    directDownloadUrl: `${downloadUrl}?download=1`,
  };
}

async function handleInitMode(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    transferId?: string;
    fileName?: string;
    mimeType?: string;
    totalSize?: number;
    totalChunks?: number;
  } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON payload for transfer init." }, { status: 400 });
  }

  const rawId = typeof body.transferId === "string" ? body.transferId.trim() : "";
  const id = rawId ? rawId : crypto.randomBytes(16).toString("hex");
  if (!isValidTransferId(id)) {
    return NextResponse.json({ error: "Invalid transferId." }, { status: 400 });
  }

  const totalSize = Number(body.totalSize);
  if (!Number.isFinite(totalSize) || totalSize <= 0) {
    return NextResponse.json({ error: "Invalid totalSize." }, { status: 400 });
  }
  if (totalSize > MAX_TRANSFER_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 25 MB temporary QR transfer limit." },
      { status: 413 }
    );
  }

  const expectedCacheChunks = Math.max(1, Math.ceil(totalSize / CACHE_CHUNK_BYTES));
  const totalChunks =
    body.totalChunks !== undefined ? Number(body.totalChunks) : expectedCacheChunks;
  if (!Number.isFinite(totalChunks) || totalChunks < 1 || totalChunks > MAX_CACHE_CHUNKS) {
    return NextResponse.json({ error: "Invalid totalChunks." }, { status: 400 });
  }

  const safeName = sanitizeFileName(String(body.fileName ?? "switchr-file.bin"));
  const mimeType = inferMimeType(safeName, String(body.mimeType ?? ""));
  const urls = buildTransferUrls(request, id, safeName);

  // Race guard: never downgrade an already-ready transfer back to uploading
  const existing = await getTransferMeta(id);
  if (existing?.status !== "ready") {
    const now = Date.now();
    await saveTransferMeta({
      id,
      fileName: safeName,
      mimeType,
      totalSize,
      totalChunks: expectedCacheChunks,
      createdAt: now,
      expiresAt: now + TRANSFER_TTL_SECONDS * 1000,
      status: "uploading",
    });
  }

  return NextResponse.json({
    transferId: id,
    status: existing?.status === "ready" ? "ready" : "uploading",
    downloadUrl: urls.downloadUrl,
    directDownloadUrl: urls.directDownloadUrl,
    fileName: safeName,
    mimeType,
    totalSize,
    expiresInSeconds: TRANSFER_TTL_SECONDS,
    isLocalLan: urls.isLocalLan,
  });
}

async function handleBinaryChunkMode(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const id = String(params.get("id") ?? "").trim();
  if (!isValidTransferId(id)) {
    return NextResponse.json({ error: "Invalid or missing transfer id." }, { status: 400 });
  }

  const chunkIndex = parseInt(String(params.get("chunkIndex") ?? ""), 10);
  const totalUploadChunks = parseInt(String(params.get("totalUploadChunks") ?? ""), 10);
  const totalSize = parseInt(String(params.get("totalSize") ?? ""), 10);

  if (
    !Number.isFinite(totalUploadChunks) ||
    totalUploadChunks < 1 ||
    totalUploadChunks > MAX_UPLOAD_CHUNKS ||
    !Number.isFinite(chunkIndex) ||
    chunkIndex < 0 ||
    chunkIndex >= totalUploadChunks
  ) {
    return NextResponse.json({ error: "Invalid chunk index or chunk count." }, { status: 400 });
  }

  if (!Number.isFinite(totalSize) || totalSize <= 0) {
    return NextResponse.json({ error: "Invalid totalSize." }, { status: 400 });
  }
  if (totalSize > MAX_TRANSFER_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 25 MB temporary QR transfer limit." },
      { status: 413 }
    );
  }

  const chunkBytes = new Uint8Array(await request.arrayBuffer());
  if (chunkBytes.byteLength === 0) {
    return NextResponse.json({ error: "Empty file chunk payload." }, { status: 400 });
  }
  if (chunkBytes.byteLength > UPLOAD_CHUNK_BYTES + 4096) {
    return NextResponse.json(
      { error: "Chunk size exceeds maximum allowed limit." },
      { status: 413 }
    );
  }

  if (
    totalUploadChunks > 1 &&
    chunkIndex < totalUploadChunks - 1 &&
    chunkBytes.byteLength !== UPLOAD_CHUNK_BYTES
  ) {
    return NextResponse.json(
      { error: "Misaligned non-final upload chunk size." },
      { status: 400 }
    );
  }

  await saveTransferUploadChunk(id, chunkIndex, chunkBytes);

  const shouldFinalize = params.get("finalize") === "1";
  if (!shouldFinalize) {
    return NextResponse.json({
      transferId: id,
      completed: false,
      chunkIndex,
    });
  }

  const safeName = sanitizeFileName(String(params.get("fileName") ?? "switchr-file.bin"));
  const mimeType = inferMimeType(safeName, String(params.get("mimeType") ?? ""));
  const totalCacheChunks = Math.max(1, Math.ceil(totalSize / CACHE_CHUNK_BYTES));
  const now = Date.now();

  await saveTransferMeta({
    id,
    fileName: safeName,
    mimeType,
    totalSize,
    totalChunks: totalCacheChunks,
    createdAt: now,
    expiresAt: now + TRANSFER_TTL_SECONDS * 1000,
    status: "ready",
  });

  const urls = buildTransferUrls(request, id, safeName);
  return NextResponse.json({
    transferId: id,
    completed: true,
    downloadUrl: urls.downloadUrl,
    directDownloadUrl: urls.directDownloadUrl,
    fileName: safeName,
    mimeType,
    totalSize,
    expiresInSeconds: TRANSFER_TTL_SECONDS,
    isLocalLan: urls.isLocalLan,
  });
}

async function handleFinalizeMode(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    transferId?: string;
    fileName?: string;
    mimeType?: string;
    totalSize?: number;
    totalChunks?: number;
  } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON payload for finalize." }, { status: 400 });
  }

  const id = typeof body.transferId === "string" ? body.transferId.trim() : "";
  if (!isValidTransferId(id)) {
    return NextResponse.json({ error: "Invalid or missing transferId." }, { status: 400 });
  }

  const totalSize = Number(body.totalSize);
  if (!Number.isFinite(totalSize) || totalSize <= 0) {
    return NextResponse.json({ error: "Invalid totalSize." }, { status: 400 });
  }
  if (totalSize > MAX_TRANSFER_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 25 MB temporary QR transfer limit." },
      { status: 413 }
    );
  }

  const expectedCacheChunks = Math.max(1, Math.ceil(totalSize / CACHE_CHUNK_BYTES));
  if (body.totalChunks !== undefined) {
    const requestedChunks = Number(body.totalChunks);
    if (
      !Number.isFinite(requestedChunks) ||
      requestedChunks < 1 ||
      requestedChunks > MAX_CACHE_CHUNKS
    ) {
      return NextResponse.json({ error: "Invalid totalChunks." }, { status: 400 });
    }
  }

  const safeName = sanitizeFileName(String(body.fileName ?? "switchr-file.bin"));
  const mimeType = inferMimeType(safeName, String(body.mimeType ?? ""));
  const now = Date.now();

  await saveTransferMeta({
    id,
    fileName: safeName,
    mimeType,
    totalSize,
    totalChunks: expectedCacheChunks,
    createdAt: now,
    expiresAt: now + TRANSFER_TTL_SECONDS * 1000,
    status: "ready",
  });

  const urls = buildTransferUrls(request, id, safeName);
  return NextResponse.json({
    transferId: id,
    completed: true,
    downloadUrl: urls.downloadUrl,
    directDownloadUrl: urls.directDownloadUrl,
    fileName: safeName,
    mimeType,
    totalSize,
    expiresInSeconds: TRANSFER_TTL_SECONDS,
    isLocalLan: urls.isLocalLan,
  });
}

async function handleLegacyMultipartUpload(request: NextRequest) {
  const formData = await request.formData();
  const fileEntry = formData.get("file");

  if (!fileEntry || typeof fileEntry === "string" || typeof fileEntry.arrayBuffer !== "function") {
    return NextResponse.json({ error: "Missing file chunk payload." }, { status: 400 });
  }

  const totalChunks = parseInt(String(formData.get("totalChunks") ?? "1"), 10);
  const chunkIndex = parseInt(String(formData.get("chunkIndex") ?? "0"), 10);

  if (
    !Number.isFinite(totalChunks) ||
    totalChunks < 1 ||
    totalChunks > MAX_CHUNKS ||
    !Number.isFinite(chunkIndex) ||
    chunkIndex < 0 ||
    chunkIndex >= totalChunks
  ) {
    return NextResponse.json({ error: "Invalid chunk index or chunk count." }, { status: 400 });
  }

  const chunkBytes = new Uint8Array(await fileEntry.arrayBuffer());
  if (chunkBytes.byteLength === 0) {
    return NextResponse.json({ error: "Empty file payload." }, { status: 400 });
  }
  // Legacy chunks are stored as a single cache entry, so they must fit the per-item cache
  // limit (CACHE_CHUNK_BYTES), not the larger multi-subchunk upload size.
  if (chunkBytes.byteLength > CACHE_CHUNK_BYTES) {
    return NextResponse.json(
      { error: "Chunk size exceeds maximum allowed limit." },
      { status: 413 }
    );
  }

  const rawTotalSize = formData.get("totalSize");
  const parsedTotalSize =
    rawTotalSize !== null ? parseInt(String(rawTotalSize), 10) : chunkBytes.byteLength;
  const totalSize =
    Number.isFinite(parsedTotalSize) && parsedTotalSize > 0
      ? parsedTotalSize
      : chunkBytes.byteLength;

  if (totalSize > MAX_TRANSFER_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 25 MB temporary QR transfer limit." },
      { status: 413 }
    );
  }

  const incomingId = String(formData.get("transferId") ?? "").trim();
  let id = incomingId;
  if (chunkIndex === 0) {
    id = crypto.randomBytes(16).toString("hex");
  } else if (!isValidTransferId(id)) {
    return NextResponse.json({ error: "Invalid or missing transferId." }, { status: 400 });
  }

  await saveTransferChunk(id, chunkIndex, chunkBytes);

  if (chunkIndex < totalChunks - 1) {
    return NextResponse.json({
      transferId: id,
      completed: false,
      chunkIndex,
    });
  }

  const rawName = String(formData.get("fileName") ?? "switchr-file.bin");
  const safeName = sanitizeFileName(rawName);
  const rawMime = String(formData.get("mimeType") ?? "");
  const mimeType = inferMimeType(safeName, rawMime);

  const now = Date.now();
  await saveTransferMeta({
    id,
    fileName: safeName,
    mimeType,
    totalSize,
    totalChunks,
    createdAt: now,
    expiresAt: now + TRANSFER_TTL_SECONDS * 1000,
    status: "ready",
  });

  const urls = buildTransferUrls(request, id, safeName);
  return NextResponse.json({
    transferId: id,
    completed: true,
    downloadUrl: urls.downloadUrl,
    directDownloadUrl: urls.directDownloadUrl,
    fileName: safeName,
    mimeType,
    totalSize,
    expiresInSeconds: TRANSFER_TTL_SECONDS,
    isLocalLan: urls.isLocalLan,
  });
}

export async function POST(request: NextRequest) {
  try {
    const mode = request.nextUrl.searchParams.get("mode");
    if (mode === "init") {
      return await handleInitMode(request);
    }
    if (mode === "chunk") {
      return await handleBinaryChunkMode(request);
    }
    if (mode === "finalize") {
      return await handleFinalizeMode(request);
    }
    return await handleLegacyMultipartUpload(request);
  } catch (err) {
    console.error("Transfer upload error:", err);
    return NextResponse.json(
      { error: "Failed to prepare mobile transfer link." },
      { status: 500 }
    );
  }
}

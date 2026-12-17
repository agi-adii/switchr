import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  detectLocalLanOrigin,
  inferMimeType,
  isValidTransferId,
  MAX_CHUNK_BYTES,
  MAX_CHUNKS,
  MAX_TRANSFER_BYTES,
  sanitizeFileName,
  saveTransferChunk,
  saveTransferMeta,
  TRANSFER_TTL_SECONDS,
} from "@/lib/transfer-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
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
    if (chunkBytes.byteLength > MAX_CHUNK_BYTES + 4096) {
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
    });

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

    return NextResponse.json({
      transferId: id,
      completed: true,
      downloadUrl,
      directDownloadUrl: `${downloadUrl}?download=1`,
      fileName: safeName,
      mimeType,
      totalSize,
      expiresInSeconds: TRANSFER_TTL_SECONDS,
      isLocalLan,
    });
  } catch (err) {
    console.error("Transfer upload error:", err);
    return NextResponse.json(
      { error: "Failed to prepare mobile transfer link." },
      { status: 500 }
    );
  }
}

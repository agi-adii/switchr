import { NextResponse, type NextRequest } from "next/server";
import {
  getTransferChunk,
  getTransferMeta,
  isInlinePreviewableMime,
  isValidTransferId,
} from "@/lib/transfer-store";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildUploadingHtmlPage(fileName: string): string {
  const safeDisplayName = escapeHtml(fileName || "your file");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <meta http-equiv="refresh" content="2" />
  <title>Preparing File Download | SwitchRX</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #EEF1F6;
      color: #181A20;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 20px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }
    .spinner {
      width: 44px;
      height: 44px;
      margin: 0 auto 16px;
      border-radius: 9999px;
      border: 3px solid rgba(238, 84, 72, 0.2);
      border-top-color: #EE5448;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    h1 {
      margin: 0 0 8px;
      font-size: 19px;
      line-height: 1.3;
    }
    p {
      margin: 0 0 12px;
      font-size: 14px;
      line-height: 1.55;
      color: #475569;
    }
    .file {
      display: inline-block;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: #181A20;
      background: #F1F5F9;
      padding: 6px 10px;
      border-radius: 8px;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="spinner" aria-hidden="true"></div>
    <h1>Preparing your file</h1>
    <p>Preparing your file — download will begin automatically in a moment...</p>
    <div class="file">${safeDisplayName}</div>
  </main>
</body>
</html>`;
}

function buildExpiredHtmlPage(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Transfer Link Expired | SwitchRX</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #EEF1F6;
      color: #181A20;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 20px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: rgba(238, 84, 72, 0.12);
      color: #EE5448;
      font-size: 22px;
      font-weight: 700;
      margin-bottom: 14px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 20px;
      line-height: 1.3;
    }
    p {
      margin: 0 0 22px;
      font-size: 14px;
      line-height: 1.55;
      color: #475569;
    }
    a.btn {
      display: inline-block;
      width: 100%;
      padding: 12px 18px;
      border-radius: 12px;
      background: #EE5448;
      color: #FFFFFF;
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">⏱</div>
    <h1>Temporary transfer link expired</h1>
    <p>Temporary transfer link expired — files auto-delete after 15 minutes for privacy. Generate a new QR code on your computer to transfer again.</p>
    <a class="btn" href="/">Open SwitchRX</a>
  </main>
</body>
</html>`;
}

function expiredResponse(): NextResponse {
  return new NextResponse(buildExpiredHtmlPage(), {
    status: 410,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function buildContentDisposition(fileName: string, mimeType: string, forceDownload: boolean): string {
  const dispositionType =
    forceDownload || !isInlinePreviewableMime(mimeType) ? "attachment" : "inline";
  const asciiFallback =
    fileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_") || "switchr-file";
  const encodedName = encodeURIComponent(fileName);
  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function handleTransferDownload(
  request: NextRequest,
  id: string,
  isHead: boolean
): Promise<NextResponse> {
  if (!isValidTransferId(id)) {
    return expiredResponse();
  }

  let meta = await getTransferMeta(id);
  if (meta && meta.status === "uploading") {
    const maxWaitMs = isHead ? 5000 : 8000;
    const deadline = Date.now() + maxWaitMs;
    while (meta && meta.status === "uploading" && Date.now() <= meta.expiresAt && Date.now() < deadline) {
      await sleep(250);
      meta = await getTransferMeta(id);
    }
  }

  if (!meta || Date.now() > meta.expiresAt) {
    return expiredResponse();
  }

  if (meta.status === "uploading") {
    if (isHead) {
      return new NextResponse(null, {
        status: 202,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          "X-Robots-Tag": "noindex, nofollow",
        },
      });
    }
    return new NextResponse(buildUploadingHtmlPage(meta.fileName), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const forceDownload = request.nextUrl.searchParams.get("download") === "1";
  const contentDisposition = buildContentDisposition(meta.fileName, meta.mimeType, forceDownload);

  const headers: Record<string, string> = {
    "Content-Type": meta.mimeType,
    "Content-Length": String(meta.totalSize),
    "Content-Disposition": contentDisposition,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
  };

  if (isHead) {
    return new NextResponse(null, { status: 200, headers });
  }

  const chunkIndices = Array.from({ length: meta.totalChunks }, (_, idx) => idx);
  const chunks = await Promise.all(chunkIndices.map((idx) => getTransferChunk(id, idx)));

  if (chunks.some((c) => c === null)) {
    return expiredResponse();
  }

  const buffers = chunks as Uint8Array[];
  const combined = Buffer.concat(buffers);
  headers["Content-Length"] = String(combined.byteLength);

  return new NextResponse(combined, {
    status: 200,
    headers,
  });
}

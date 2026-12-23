"use client";

import { useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { Check, CircleAlert, Copy } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatSize } from "@/lib/file-types";
import {
  CACHE_CHUNK_BYTES,
  MAX_TRANSFER_BYTES,
  UPLOAD_CHUNK_BYTES,
  sanitizeFileName,
} from "@/lib/transfer-constants";

interface Props {
  fileName: string;
  blob: Blob;
  onClose: () => void;
}

interface TransferJob {
  phase: "preparing" | "uploading" | "ready" | "error";
  progress: number;
  qrSrc: string;
  shareUrl: string;
  isLocalLan: boolean;
  errorMessage: string;
  expiresAt: number;
}

const IDLE_JOB: TransferJob = {
  phase: "preparing",
  progress: 0,
  qrSrc: "",
  shareUrl: "",
  isLocalLan: false,
  errorMessage: "",
  expiresAt: 0,
};

const UPLOAD_CONCURRENCY = 4;

// Module-level store so active uploads continue even if modal is closed and reopened
const transferJobs = new Map<string, TransferJob>();
const activeRuns = new Map<string, number>();
const listeners = new Set<() => void>();
let nextRunToken = 1;

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeTransfers(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setTransferJob(key: string, patch: Partial<TransferJob>) {
  const prev = transferJobs.get(key) ?? IDLE_JOB;
  transferJobs.set(key, { ...prev, ...patch });
  notifyListeners();
}

/** One transfer per result, so closing and reopening the dialog doesn't upload twice. */
const transferKeys = new WeakMap<Blob, string>();
function keyFor(blob: Blob): string {
  let key = transferKeys.get(blob);
  if (!key) {
    key = crypto.randomUUID();
    transferKeys.set(blob, key);
  }
  return key;
}

function getReusableJob(key: string): TransferJob | undefined {
  const job = transferJobs.get(key);
  if (!job) return undefined;
  if (job.phase === "error") return undefined;
  if (job.phase === "ready" && job.expiresAt - Date.now() <= 60_000) {
    transferJobs.delete(key);
    return undefined;
  }
  return job;
}

function generateTransferIdHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

async function renderQrPng(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#09090b",
      light: "#ffffff",
    },
  });
}

function uploadBinaryChunkOnce(
  url: string,
  chunkBlob: Blob,
  onProgress: (loadedBytes: number) => void
): Promise<{
  status: number;
  data: {
    transferId?: string;
    completed?: boolean;
    downloadUrl?: string;
    expiresInSeconds?: number;
    isLocalLan?: boolean;
    error?: string;
  };
}> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.responseType = "json";

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onProgress(evt.loaded);
      }
    };

    xhr.onload = () => {
      let data = xhr.response;
      if (!data || typeof data !== "object") {
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          data = {};
        }
      }
      resolve({ status: xhr.status, data });
    };

    xhr.onerror = () => {
      reject(new Error("The upload stopped. Check your connection and try again."));
    };

    xhr.ontimeout = () => {
      reject(new Error("The upload took too long. Check your connection and try again."));
    };

    xhr.send(chunkBlob);
  });
}

async function uploadBinaryChunkWithXhr(
  url: string,
  chunkBlob: Blob,
  onLoadedBytes: (loadedBytes: number) => void
) {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      onLoadedBytes(0);
      const res = await uploadBinaryChunkOnce(url, chunkBlob, onLoadedBytes);
      if (res.status >= 200 && res.status < 300) {
        onLoadedBytes(chunkBlob.size);
        return res.data;
      }

      const message = res.data?.error || `Upload failed (HTTP ${res.status}).`;
      // Do not retry deterministic 4xx client/limit errors
      if (res.status >= 400 && res.status < 500) {
        throw new Error(message);
      }
      lastError = new Error(message);
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error("Upload failed.");
      // Re-throw non-retryable 4xx errors immediately
      if (
        attempt === 0 &&
        (errorObj.message.includes("exceeds") ||
          errorObj.message.includes("Invalid") ||
          errorObj.message.includes("HTTP 4"))
      ) {
        throw errorObj;
      }
      lastError = errorObj;
    }

    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  throw lastError ?? new Error("The upload didn't finish. Try again.");
}

async function postJson<T>(url: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${res.status}).`);
  }
  return data;
}

async function startTransferJob(
  cacheKey: string,
  blob: Blob,
  fileName: string
) {
  const runToken = nextRunToken++;
  activeRuns.set(cacheKey, runToken);

  const isStale = () => activeRuns.get(cacheKey) !== runToken;

  transferJobs.set(cacheKey, {
    phase: "preparing",
    progress: 2,
    qrSrc: "",
    shareUrl: "",
    isLocalLan: false,
    errorMessage: "",
    expiresAt: 0,
  });
  notifyListeners();

  try {
    if (blob.size === 0) {
      throw new Error("This file is empty, so there is nothing to send.");
    }

    if (blob.size > MAX_TRANSFER_BYTES) {
      throw new Error(
        `This file is ${formatSize(blob.size)}. Only files up to 25 MB can be sent to a phone. Download it and send it another way.`
      );
    }

    const transferId = generateTransferIdHex();
    const safeName = sanitizeFileName(fileName);
    const mimeType = blob.type || "application/octet-stream";
    const totalUploadChunks = Math.max(1, Math.ceil(blob.size / UPLOAD_CHUNK_BYTES));
    const totalCacheChunks = Math.max(1, Math.ceil(blob.size / CACHE_CHUNK_BYTES));

    setTransferJob(cacheKey, {
      phase: "uploading",
      progress: 4,
    });

    const hostname = window.location.hostname.toLowerCase();
    const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";

    let initPromise: Promise<{
      downloadUrl: string;
      expiresInSeconds?: number;
      isLocalLan?: boolean;
    }> | null = null;

    const triggerInit = () =>
      postJson<{
        downloadUrl: string;
        expiresInSeconds?: number;
        isLocalLan?: boolean;
      }>("/api/transfer?mode=init", {
        transferId,
        fileName: safeName,
        mimeType,
        totalSize: blob.size,
        totalChunks: totalCacheChunks,
      });

    if (isLocalhost) {
      // Await tiny init on localhost so we encode the reachable LAN Wi-Fi IP in the QR code
      initPromise = triggerInit();
      const initData = await initPromise;
      if (isStale()) return;

      const qrDataUrl = await renderQrPng(initData.downloadUrl);
      if (isStale()) return;

      setTransferJob(cacheKey, {
        shareUrl: initData.downloadUrl,
        qrSrc: qrDataUrl,
        isLocalLan: Boolean(initData.isLocalLan),
      });
    } else {
      // Production: deterministic URL is known immediately — render QR in ~25 ms!
      const deterministicUrl = `${window.location.origin}/api/transfer/${transferId}/${encodeURIComponent(safeName)}`;
      const qrDataUrl = await renderQrPng(deterministicUrl);
      if (isStale()) return;

      setTransferJob(cacheKey, {
        shareUrl: deterministicUrl,
        qrSrc: qrDataUrl,
        isLocalLan: false,
      });

      // Always register the transfer as "uploading" right away: the QR is already on screen,
      // and without metadata a phone that scans before the upload finishes gets "link expired".
      initPromise = triggerInit();
    }

    let lastProgressUpdate = 0;
    const loadedPerChunk = new Array<number>(totalUploadChunks).fill(0);

    const reportProgress = (force = false) => {
      if (isStale()) return;
      const now = performance.now();
      if (!force && now - lastProgressUpdate < 50) return;
      lastProgressUpdate = now;

      let totalLoaded = 0;
      for (let i = 0; i < loadedPerChunk.length; i++) {
        totalLoaded += loadedPerChunk[i];
      }
      const pct = Math.max(5, Math.min(97, Math.round((totalLoaded / blob.size) * 97)));
      setTransferJob(cacheKey, { progress: pct });
    };

    // Single-request fast path (upload + finalize together) is only safe when init has already
    // completed (localhost). Otherwise a late init could overwrite "ready" back to "uploading",
    // so fall through to the upload-then-finalize path, which awaits init before finalizing.
    if (totalUploadChunks === 1 && isLocalhost) {
      const qs = new URLSearchParams({
        mode: "chunk",
        id: transferId,
        chunkIndex: "0",
        totalUploadChunks: "1",
        totalSize: String(blob.size),
        finalize: "1",
        fileName: safeName,
        mimeType,
      });

      const finalData = await uploadBinaryChunkWithXhr(
        `/api/transfer?${qs.toString()}`,
        blob,
        (loaded) => {
          loadedPerChunk[0] = loaded;
          reportProgress();
        }
      );

      if (isStale()) return;

      const resolvedUrl =
        finalData.downloadUrl ||
        transferJobs.get(cacheKey)?.shareUrl ||
        `${window.location.origin}/api/transfer/${transferId}/${encodeURIComponent(safeName)}`;
      const ttlMs = (finalData.expiresInSeconds ?? 900) * 1000;

      setTransferJob(cacheKey, {
        phase: "ready",
        progress: 100,
        shareUrl: resolvedUrl,
        isLocalLan: Boolean(finalData.isLocalLan ?? transferJobs.get(cacheKey)?.isLocalLan),
        expiresAt: Date.now() + ttlMs,
      });
      return;
    }

    // Multi-chunk parallel upload pool (up to 4 concurrent raw binary streams)
    let cursor = 0;
    const uploadNextChunk = async (): Promise<void> => {
      while (true) {
        const idx = cursor++;
        if (idx >= totalUploadChunks || isStale()) return;

        const start = idx * UPLOAD_CHUNK_BYTES;
        const end = Math.min(blob.size, start + UPLOAD_CHUNK_BYTES);
        const chunkBlob = blob.slice(start, end);

        const qs = new URLSearchParams({
          mode: "chunk",
          id: transferId,
          chunkIndex: String(idx),
          totalUploadChunks: String(totalUploadChunks),
          totalSize: String(blob.size),
        });

        await uploadBinaryChunkWithXhr(`/api/transfer?${qs.toString()}`, chunkBlob, (loaded) => {
          loadedPerChunk[idx] = loaded;
          reportProgress();
        });
      }
    };

    const workerCount = Math.min(UPLOAD_CONCURRENCY, totalUploadChunks);
    const workers = Array.from({ length: workerCount }, () => uploadNextChunk());
    await Promise.all(workers);
    if (isStale()) return;

    reportProgress(true);

    // Ensure init finishes before finalizing so metadata never races backward to "uploading"
    if (initPromise) {
      await initPromise.catch(() => {});
    }
    if (isStale()) return;

    const finalData = await postJson<{
      downloadUrl: string;
      expiresInSeconds?: number;
      isLocalLan?: boolean;
    }>("/api/transfer?mode=finalize", {
      transferId,
      fileName: safeName,
      mimeType,
      totalSize: blob.size,
      totalChunks: totalCacheChunks,
    });
    if (isStale()) return;

    const ttlMs = (finalData.expiresInSeconds ?? 900) * 1000;
    setTransferJob(cacheKey, {
      phase: "ready",
      progress: 100,
      shareUrl: finalData.downloadUrl,
      isLocalLan: Boolean(finalData.isLocalLan),
      expiresAt: Date.now() + ttlMs,
    });
  } catch (err) {
    if (isStale()) return;
    setTransferJob(cacheKey, {
      phase: "error",
      errorMessage:
        err instanceof Error ? err.message : "The file couldn't be sent. Check your connection and try again.",
    });
  }
}

export function QrModal({ fileName, blob, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const key = keyFor(blob);
  const job = useSyncExternalStore(
    subscribeTransfers,
    () => transferJobs.get(key),
    () => undefined
  );
  const begin = () => void startTransferJob(key, blob, fileName);

  // Nothing is uploaded until the visitor agrees here.
  if (!job || !getReusableJob(key)) {
    return (
      <Modal title="Send to phone" onClose={onClose}>
        {job?.phase === "error" ? (
          <p role="alert" className="mb-4 flex gap-2 rounded-card bg-destructive-surface p-4 text-sm">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
            {job.errorMessage}
          </p>
        ) : (
          <p>
            To reach your phone, <strong className="break-all font-semibold">{fileName}</strong> ({formatSize(blob.size)}) has
            to be uploaded.
          </p>
        )}
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>This is the only feature that sends a file off your device.</li>
          <li>Anyone who has the link can open the file.</li>
          <li>The link stops working after 15 minutes.</li>
        </ul>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={buttonClass()}>
            Cancel
          </button>
          <button type="button" onClick={begin} className={buttonClass({ variant: "primary" })}>
            {job ? "Try again" : "Upload and show code"}
          </button>
        </div>
      </Modal>
    );
  }

  const ready = job.phase === "ready";
  const copyLink = async () => {
    await navigator.clipboard.writeText(job.shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal title="Send to phone" onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        {/* QR codes need dark squares on white, in dark mode too. */}
        <div className="flex h-60 w-60 items-center justify-center rounded-card border border-border bg-white p-2">
          {ready ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={job.qrSrc} alt="QR code that opens the file on your phone" className="h-full w-full" />
          ) : (
            <p className="text-sm tabular-nums text-neutral-700" role="status">
              Uploading… {job.progress}%
            </p>
          )}
        </div>
        <p className="mt-4 text-sm">
          {ready ? "Point your phone's camera at the code to open the file." : "The code appears when the upload is done."}
        </p>
        {job.isLocalLan && (
          <p className="mt-1 text-sm text-muted-foreground">Your phone has to be on the same Wi-Fi.</p>
        )}
        {ready && (
          <p className="mt-1 text-sm text-muted-foreground">
            Works until {new Date(job.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.
          </p>
        )}
        <button type="button" disabled={!ready} onClick={() => void copyLink()} className={buttonClass({ className: "mt-5" })}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
    </Modal>
  );
}

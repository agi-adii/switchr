"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  QrCode,
  Smartphone,
  Copy,
  Check,
  Clock,
  ShieldCheck,
  Loader2,
  RefreshCw,
  AlertCircle,
  Wifi,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { formatFileSize } from "@/lib/registry";
import {
  CACHE_CHUNK_BYTES,
  MAX_TRANSFER_BYTES,
  UPLOAD_CHUNK_BYTES,
  sanitizeFileName,
} from "@/lib/transfer-constants";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  fileName: string;
  fileUrl: string;
  fileSize?: number;
}

interface TransferJob {
  phase: "preparing" | "uploading" | "ready" | "error";
  progress: number;
  qrSrc: string;
  shareUrl: string;
  actualSize?: number;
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
    width: 240,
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
      reject(new Error("Network error while uploading file chunk."));
    };

    xhr.ontimeout = () => {
      reject(new Error("Upload timed out while preparing mobile link."));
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

  throw lastError ?? new Error("Failed to upload file chunk.");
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
  fileUrl: string,
  fileName: string,
  initialSize?: number
) {
  const runToken = nextRunToken++;
  activeRuns.set(cacheKey, runToken);

  const isStale = () => activeRuns.get(cacheKey) !== runToken;

  transferJobs.set(cacheKey, {
    phase: "preparing",
    progress: 2,
    qrSrc: "",
    shareUrl: "",
    actualSize: initialSize,
    isLocalLan: false,
    errorMessage: "",
    expiresAt: 0,
  });
  notifyListeners();

  try {
    const res = await fetch(fileUrl);
    if (isStale()) return;
    if (!res.ok) {
      throw new Error("Could not read converted file from browser memory.");
    }

    const blob = await res.blob();
    if (isStale()) return;

    if (blob.size === 0) {
      throw new Error("Converted file is empty.");
    }

    if (blob.size > MAX_TRANSFER_BYTES) {
      throw new Error(
        `File is ${formatFileSize(blob.size)}, which exceeds the 25 MB temporary QR transfer limit. Please use Download File directly.`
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
      actualSize: blob.size,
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
        err instanceof Error ? err.message : "Failed to prepare temporary QR transfer.",
    });
  }
}

export function QrModal({ isOpen, onClose, fileName, fileUrl, fileSize }: Props) {
  const [copied, setCopied] = useState(false);

  const cacheKey = `${fileUrl}::${fileName}`;

  const job = useSyncExternalStore(
    subscribeTransfers,
    () => (fileUrl ? transferJobs.get(cacheKey) ?? IDLE_JOB : IDLE_JOB),
    () => IDLE_JOB
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !fileUrl) return;
    if (!getReusableJob(cacheKey)) {
      void startTransferJob(cacheKey, fileUrl, fileName, fileSize);
    }
  }, [isOpen, cacheKey, fileUrl, fileName, fileSize]);

  if (!isOpen) return null;

  const displaySize = job.actualSize ?? fileSize;

  const handleRetry = () => {
    transferJobs.delete(cacheKey);
    void startTransferJob(cacheKey, fileUrl, fileName, fileSize);
  };

  const handleCopyLink = () => {
    if (!job.shareUrl) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(job.shareUrl);
      setCopied(true);
      toast.success("File download link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-background/80 backdrop-blur-sm overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-md max-h-[calc(100vh-1.5rem)] overflow-y-auto my-auto p-5 sm:p-6 bg-card border border-border rounded-2xl shadow-2xl"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-4 pr-8">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-none">Scan to Mobile</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Download your converted file directly to phone or tablet
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center p-5 bg-white rounded-xl border border-border/40 shadow-inner my-3 min-h-[228px]">
            {job.phase === "error" ? (
              <div className="w-56 flex flex-col items-center text-center gap-3 py-4">
                <AlertCircle className="w-9 h-9 text-destructive" />
                <p className="text-xs text-zinc-700 leading-relaxed">{job.errorMessage}</p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry QR Transfer
                </button>
              </div>
            ) : job.qrSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={job.qrSrc}
                alt="Direct File Download QR Code"
                className="w-44 h-44 rounded-lg shadow-sm"
              />
            ) : (
              <div className="w-44 h-44 flex flex-col items-center justify-center text-zinc-600 text-xs gap-2.5">
                <Loader2 className="w-7 h-7 animate-spin text-primary" />
                <span className="font-medium">Generating QR link...</span>
              </div>
            )}

            <span className="text-[11px] font-mono text-zinc-600 mt-3 font-medium truncate max-w-xs">
              {fileName}
              {displaySize ? ` • ${formatFileSize(displaySize)}` : ""}
            </span>

            {job.phase === "uploading" && job.qrSrc && (
              <div className="w-full max-w-[240px] mt-2.5 flex flex-col items-center gap-1.5">
                <div className="w-full h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-150"
                    style={{ width: `${job.progress}%` }}
                  />
                </div>
                <span className="text-[11px] text-zinc-600 font-medium">
                  Syncing file... {job.progress}% • Ready to scan now
                </span>
              </div>
            )}

            {job.phase === "ready" && (
              <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                Ready for instant download
              </div>
            )}
          </div>

          <div className="space-y-2 mt-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary shrink-0" />
              <span>Scan to open or save your converted file directly</span>
            </div>
            {job.isLocalLan && (
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <Wifi className="w-4 h-4 shrink-0" />
                <span>Make sure your phone is connected to the same Wi-Fi</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Expires automatically in 15 minutes for privacy</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-green-500 shrink-0" />
              <span>100% free • Direct file link • No app installation needed</span>
            </div>
          </div>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={!job.shareUrl}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold rounded-lg transition-colors border border-border disabled:opacity-50 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied Link" : "Copy Download Link"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold rounded-lg transition-colors shadow-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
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
} from "lucide-react";
import { toast } from "sonner";
import { formatFileSize } from "@/lib/registry";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  fileName: string;
  fileUrl: string;
  fileSize?: number;
}

interface CachedTransfer {
  downloadUrl: string;
  directDownloadUrl: string;
  expiresAt: number;
  actualSize: number;
  isLocalLan: boolean;
}

const MAX_TRANSFER_BYTES = 25 * 1024 * 1024;
const CHUNK_BYTES = 900 * 1024;

// Cache active QR transfers per file URL + name so reopening the modal reuses the link
const transferCache = new Map<string, CachedTransfer>();

async function renderQrPng(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 260,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#09090b",
      light: "#ffffff",
    },
  });
}

export function QrModal({ isOpen, onClose, fileName, fileUrl, fileSize }: Props) {
  const [status, setStatus] = useState<"idle" | "uploading" | "ready" | "error">("idle");
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [qrSrc, setQrSrc] = useState<string>("");
  const [shareUrl, setShareUrl] = useState<string>("");
  const [actualSize, setActualSize] = useState<number | undefined>(fileSize);
  const [isLocalLan, setIsLocalLan] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [retryToken, setRetryToken] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const prepareTransfer = useCallback(
    async (signal: AbortSignal, bypassCache = false) => {
      const cacheKey = `${fileUrl}::${fileName}`;
      const cached = !bypassCache ? transferCache.get(cacheKey) : undefined;

      if (cached && cached.expiresAt - Date.now() > 60_000) {
        try {
          const qrDataUrl = await renderQrPng(cached.downloadUrl);
          if (signal.aborted) return;
          setQrSrc(qrDataUrl);
          setShareUrl(cached.downloadUrl);
          setActualSize(cached.actualSize);
          setIsLocalLan(cached.isLocalLan);
          setUploadProgress(100);
          setStatus("ready");
          return;
        } catch {
          transferCache.delete(cacheKey);
        }
      }

      setStatus("uploading");
      setUploadProgress(5);
      setErrorMessage("");
      setQrSrc("");
      setShareUrl("");

      try {
        const res = await fetch(fileUrl, { signal });
        if (!res.ok) {
          throw new Error("Could not read converted file from browser memory.");
        }

        const blob = await res.blob();
        if (signal.aborted) return;

        if (blob.size === 0) {
          throw new Error("Converted file is empty.");
        }

        if (blob.size > MAX_TRANSFER_BYTES) {
          throw new Error(
            `File is ${formatFileSize(blob.size)}, which exceeds the 25 MB temporary QR transfer limit. Please use Download File directly.`
          );
        }

        setActualSize(blob.size);
        const totalChunks = Math.max(1, Math.ceil(blob.size / CHUNK_BYTES));
        let transferId = "";
        let finalData: {
          transferId: string;
          downloadUrl: string;
          directDownloadUrl: string;
          expiresInSeconds?: number;
          isLocalLan?: boolean;
        } | null = null;

        for (let idx = 0; idx < totalChunks; idx++) {
          if (signal.aborted) return;

          const start = idx * CHUNK_BYTES;
          const end = Math.min(blob.size, start + CHUNK_BYTES);
          const chunk = blob.slice(start, end, blob.type || "application/octet-stream");

          const form = new FormData();
          form.append("file", chunk, fileName);
          form.append("fileName", fileName);
          form.append("mimeType", blob.type || "application/octet-stream");
          form.append("chunkIndex", String(idx));
          form.append("totalChunks", String(totalChunks));
          form.append("totalSize", String(blob.size));
          if (transferId) {
            form.append("transferId", transferId);
          }

          const uploadRes = await fetch("/api/transfer", {
            method: "POST",
            body: form,
            signal,
          });

          const payload = await uploadRes.json().catch(() => ({}));
          if (!uploadRes.ok) {
            throw new Error(payload?.error || "Failed to upload temporary mobile transfer.");
          }

          transferId = payload.transferId;
          setUploadProgress(Math.round(((idx + 1) / totalChunks) * 95));

          if (payload.completed) {
            finalData = payload;
          }
        }

        if (!finalData?.downloadUrl) {
          throw new Error("Transfer server did not return a download link.");
        }

        const qrDataUrl = await renderQrPng(finalData.downloadUrl);
        if (signal.aborted) return;

        const ttlMs = (finalData.expiresInSeconds ?? 900) * 1000;
        const entry: CachedTransfer = {
          downloadUrl: finalData.downloadUrl,
          directDownloadUrl: finalData.directDownloadUrl || `${finalData.downloadUrl}?download=1`,
          expiresAt: Date.now() + ttlMs,
          actualSize: blob.size,
          isLocalLan: Boolean(finalData.isLocalLan),
        };
        transferCache.set(cacheKey, entry);

        setShareUrl(entry.downloadUrl);
        setQrSrc(qrDataUrl);
        setIsLocalLan(entry.isLocalLan);
        setUploadProgress(100);
        setStatus("ready");
      } catch (err) {
        if (signal.aborted || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setStatus("error");
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to prepare temporary QR transfer."
        );
      }
    },
    [fileUrl, fileName]
  );

  useEffect(() => {
    if (!isOpen || !fileUrl) return;
    const controller = new AbortController();
    void prepareTransfer(controller.signal, retryToken > 0);
    return () => {
      controller.abort();
    };
  }, [isOpen, fileUrl, retryToken, prepareTransfer]);

  if (!isOpen) return null;

  const displaySize = actualSize ?? fileSize;

  const handleCopyLink = () => {
    if (!shareUrl) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("File download link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-md p-6 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-none">Scan to Mobile</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Download your converted file directly to phone or tablet
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center p-6 bg-white rounded-xl border border-border/40 shadow-inner my-3 min-h-[252px]">
            {status === "ready" && qrSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrSrc} alt="Direct File Download QR Code" className="w-48 h-48 rounded-lg shadow-sm" />
            ) : status === "error" ? (
              <div className="w-56 flex flex-col items-center text-center gap-3 py-4">
                <AlertCircle className="w-9 h-9 text-destructive" />
                <p className="text-xs text-zinc-700 leading-relaxed">{errorMessage}</p>
                <button
                  type="button"
                  onClick={() => setRetryToken((t) => t + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry QR Transfer
                </button>
              </div>
            ) : (
              <div className="w-48 h-48 flex flex-col items-center justify-center text-zinc-600 text-xs gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-primary" />
                <span className="font-medium">Preparing file link... {uploadProgress}%</span>
                <div className="w-36 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
            <span className="text-[11px] font-mono text-zinc-600 mt-3 font-medium truncate max-w-xs">
              {fileName}
              {displaySize ? ` • ${formatFileSize(displaySize)}` : ""}
            </span>
          </div>

          <div className="space-y-2 mt-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary shrink-0" />
              <span>Scan to open or save your converted file directly</span>
            </div>
            {isLocalLan && (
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

          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={!shareUrl}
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

"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Breadcrumbs, BreadcrumbItem } from "@/components/breadcrumbs";
import {
  UploadCloud,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  QrCode,
  RotateCcw,
  Trash2,
  AlertCircle,
  FileCheck,
  FilePlus2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { formatFileSize } from "@/lib/registry";
import { PreviewModal } from "@/components/preview-modal";
import { QrModal } from "@/components/qr-modal";
import { saveHistoryItem } from "@/lib/history-store";
import { toast } from "sonner";

export interface ConvertResult {
  url: string;
  newSize?: number;
  downloadName?: string;
  extractedFiles?: Array<{
    name: string;
    size: number;
    url: string;
  }>;
}

interface Props {
  title: string;
  description: string;
  breadcrumbs: BreadcrumbItem[];
  accept?: string;
  recommendedFormats: string[];
  moreFormats?: string[];
  defaultTarget: string;
  category: string;
  allowMultiple?: boolean;
  defaultShowAdvanced?: boolean;
  hideHeader?: boolean;
  actionLabel?: string;
  advancedOptionsNode?: React.ReactNode;
  onConvert: (
    file: File,
    toFormat: string,
    onProgress: (p: number) => void
  ) => Promise<ConvertResult>;
  onConvertMultiple?: (
    files: File[],
    toFormat: string,
    onProgress: (p: number) => void
  ) => Promise<ConvertResult>;
}

function ConverterQuerySync({
  onSync,
}: {
  recommendedFormats?: string[];
  moreFormats?: string[];
  onSync: (params: { from: string | null; to: string | null; mode: string | null }) => void;
}) {
  const searchParams = useSearchParams();
  const onSyncRef = useRef(onSync);
  useEffect(() => {
    onSyncRef.current = onSync;
  });
  const queryKey = searchParams.toString();

  useEffect(() => {
    const from = searchParams.get("from")?.toLowerCase() || null;
    const to = searchParams.get("to")?.toLowerCase() || null;
    const mode = searchParams.get("mode")?.toLowerCase() || null;
    onSyncRef.current({ from, to, mode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);
  return null;
}

export function ConverterTemplate({
  title,
  description,
  breadcrumbs,
  accept,
  recommendedFormats,
  moreFormats = [],
  defaultTarget,
  category,
  allowMultiple = false,
  defaultShowAdvanced = false,
  hideHeader = false,
  actionLabel,
  advancedOptionsNode,
  onConvert,
  onConvertMultiple,
}: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<string>(defaultTarget);
  const [showMoreFormats, setShowMoreFormats] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(defaultShowAdvanced);
  const [pairHeading, setPairHeading] = useState<string | null>(null);

  // Conversion execution states
  const [stage, setStage] = useState<"idle" | "processing" | "completed" | "error">("idle");
  const [stageText, setStageText] = useState("Processing...");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals
  const [previewOpen, setPreviewOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const addMoreInputRef = useRef<HTMLInputElement>(null);

  const primaryFile = files[0] ?? null;

  const handleFilesSelected = (incoming: FileList | File[], append = false) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;

    if (allowMultiple) {
      setFiles((prev) => (append ? [...prev, ...arr] : arr));
    } else {
      setFiles([arr[0]]);
    }
    setStage("idle");
    setResult(null);
    setErrorMsg(null);
    setProgress(0);
  };

  const moveFile = (index: number, dir: "up" | "down") => {
    setFiles((prev) => {
      const next = [...prev];
      const swapIdx = dir === "up" ? index - 1 : index + 1;
      if (swapIdx < 0 || swapIdx >= next.length) return prev;
      [next[index], next[swapIdx]] = [next[swapIdx], next[index]];
      return next;
    });
  };

  const removeSingleFile = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setStage("idle");
        setResult(null);
        setErrorMsg(null);
        setProgress(0);
      }
      return next;
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files, allowMultiple && files.length > 0);
    }
  };

  const handleConvertClick = async () => {
    if (files.length === 0) return;
    setStage("processing");
    setErrorMsg(null);
    setProgress(0.1);
    setStageText("Analyzing file...");

    const stageTimer = setTimeout(() => setStageText("Processing in browser..."), 350);

    try {
      const onProgressCb = (p: number) => {
        setProgress(Math.max(0.15, p));
        if (p > 0.8) setStageText("Finalizing output...");
      };

      const res =
        allowMultiple && onConvertMultiple
          ? await onConvertMultiple(files, selectedFormat, onProgressCb)
          : await onConvert(files[0], selectedFormat, onProgressCb);

      clearTimeout(stageTimer);
      setStageText("Completed!");
      setProgress(1.0);
      setResult(res);
      setStage("completed");

      const firstFile = files[0];
      const actualFormat =
        res.downloadName?.split(".").pop()?.toLowerCase() || selectedFormat;
      const totalOriginalSize = files.reduce((acc, f) => acc + f.size, 0);

      saveHistoryItem({
        fileName:
          files.length > 1
            ? `${firstFile.name} (+${files.length - 1} more)`
            : firstFile.name,
        fromFormat: firstFile.name.split(".").pop()?.toLowerCase() || "",
        toFormat: actualFormat,
        originalSize: totalOriginalSize,
        convertedSize: res.newSize,
        downloadUrl: res.url,
        category,
      });

      toast.success(`Successfully processed ${actualFormat.toUpperCase()}!`);
    } catch (err: any) {
      console.error(err);
      setStage("error");
      setErrorMsg(err.message || "Failed to convert file. Please check file format.");
      toast.error("Conversion failed: " + (err.message || "Unknown error"));
    } finally {
      clearTimeout(stageTimer);
    }
  };

  const resetAll = () => {
    setFiles([]);
    setStage("idle");
    setResult(null);
    setErrorMsg(null);
    setProgress(0);
  };

  const finalDownloadName =
    result?.downloadName ||
    `switchr-${primaryFile?.name.replace(/\.[^/.]+$/, "") || "file"}.${selectedFormat}`;

  const finalFormat =
    finalDownloadName.split(".").pop()?.toLowerCase() || selectedFormat;

  return (
    <div className="w-full max-w-3xl mx-auto py-8 px-4 sm:px-6">
      <Suspense fallback={null}>
        <ConverterQuerySync
          recommendedFormats={recommendedFormats}
          moreFormats={moreFormats}
          onSync={({ from, to, mode }) => {
            if (to) {
              if (recommendedFormats.includes(to)) {
                setSelectedFormat(to);
              } else if (moreFormats.includes(to)) {
                setSelectedFormat(to);
                setShowMoreFormats(true);
              }
            }
            if (mode === "resize") {
              setShowAdvanced(true);
            }
            if (from && to) {
              setPairHeading(`Convert ${from.toUpperCase()} to ${to.toUpperCase()}`);
            } else {
              setPairHeading(null);
            }
          }}
        />
      </Suspense>
      {breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}

      {/* 1. Page Header */}
      {!hideHeader && (
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="text-center space-y-2 mb-8"
        >
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {pairHeading || title}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto">
            {description}
          </p>
        </motion.div>
      )}

      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        {/* 2. Upload Card (If no files selected) */}
        {files.length === 0 && (
          <motion.div
            whileHover={{ scale: isDragging ? 1.01 : 1.004 }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`glass-dropzone rounded-2xl w-full aspect-[2.6/1] sm:aspect-[3.2/1] flex flex-col items-center justify-center p-6 cursor-pointer ${
              isDragging ? "glass-dropzone-active" : ""
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple={allowMultiple}
              accept={accept}
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFilesSelected(e.target.files, false);
                }
                e.target.value = "";
              }}
              className="hidden"
            />
            <motion.div
              animate={isDragging ? { scale: 1.15, y: -4 } : { scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3"
            >
              <UploadCloud className="w-6 h-6" />
            </motion.div>
            <p className="text-sm font-bold text-foreground">
              {isDragging
                ? "Release to upload"
                : allowMultiple
                ? "Drop one or multiple files here"
                : "Drop your file here"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              or{" "}
              <span className="text-primary font-semibold underline">
                {allowMultiple ? "Choose Files" : "Choose File"}
              </span>{" "}
              from device
            </p>
          </motion.div>
        )}

        {/* 3. Selected File(s) Details */}
        {files.length > 0 && (
          <div className="space-y-2.5">
            {allowMultiple && stage !== "completed" && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">
                  Selected Files ({files.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addMoreInputRef.current?.click()}
                    disabled={stage === "processing"}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-semibold hover:bg-primary/15 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    Add More Files
                  </button>
                  <input
                    ref={addMoreInputRef}
                    type="file"
                    multiple
                    accept={accept}
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFilesSelected(e.target.files, true);
                      }
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-muted/40 border border-border"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 font-bold text-xs">
                      {allowMultiple ? idx + 1 : <FileCheck className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold truncate text-foreground">
                        {f.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                        {formatFileSize(f.size)} •{" "}
                        {f.name.split(".").pop()?.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    {allowMultiple && files.length > 1 && stage !== "completed" && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, "up")}
                          disabled={idx === 0 || stage === "processing"}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, "down")}
                          disabled={idx === files.length - 1 || stage === "processing"}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        allowMultiple ? removeSingleFile(idx) : resetAll()
                      }
                      disabled={stage === "processing"}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50 cursor-pointer"
                      title="Remove file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Format Selection */}
        {files.length > 0 &&
          stage !== "completed" &&
          (recommendedFormats.length > 1 || moreFormats.length > 0) && (
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-bold text-foreground">
                Convert to:
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {recommendedFormats.map((fmt) => (
                  <button
                    type="button"
                    key={fmt}
                    onClick={() => setSelectedFormat(fmt)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-colors border cursor-pointer ${
                      selectedFormat === fmt
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-muted/50 border-border hover:bg-muted text-foreground"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}

                {moreFormats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMoreFormats(!showMoreFormats)}
                    className="px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground border border-dashed border-border cursor-pointer"
                  >
                    {showMoreFormats
                      ? "Less formats"
                      : `More formats (${moreFormats.length})`}
                  </button>
                )}
              </div>

              {showMoreFormats && moreFormats.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {moreFormats.map((fmt) => (
                    <button
                      type="button"
                      key={fmt}
                      onClick={() => setSelectedFormat(fmt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors border cursor-pointer ${
                        selectedFormat === fmt
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-muted/30 border-border hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* 5. Collapsible / Inline Options */}
        {files.length > 0 && advancedOptionsNode && stage !== "completed" && (
          <div className="pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground py-1 cursor-pointer"
            >
              <span>Options &amp; Settings</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  showAdvanced ? "rotate-180" : ""
                }`}
              />
            </button>
            <AnimatePresence>
              {showAdvanced && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="pt-3 overflow-hidden"
                >
                  {advancedOptionsNode}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* 6. Primary Convert Action Button */}
        {files.length > 0 && stage === "idle" && (
          <button
            type="button"
            onClick={handleConvertClick}
            className="w-full py-3 px-4 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors shadow-md shadow-primary/20 flex items-center justify-center gap-2 cursor-pointer"
          >
            {actionLabel || `Convert to ${selectedFormat.toUpperCase()}`}
          </button>
        )}

        {/* 7. Progress Stage Screen */}
        {stage === "processing" && (
          <div className="py-6 space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-foreground">{stageText}</span>
              <span className="font-mono text-primary">
                {Math.round(progress * 100)}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-full"
                initial={{ width: "0%" }}
                animate={{ width: `${Math.round(progress * 100)}%` }}
                transition={{ ease: "easeOut", duration: 0.2 }}
              />
            </div>
          </div>
        )}

        {/* Error Feedback */}
        {stage === "error" && errorMsg && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-destructive">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Conversion Error</span>
            </div>
            <p className="text-xs text-muted-foreground">{errorMsg}</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleConvertClick}
                className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="px-3 py-1.5 bg-muted text-foreground rounded-lg text-xs font-semibold hover:bg-muted/80 cursor-pointer"
              >
                Try Another File
              </button>
            </div>
          </div>
        )}

        {/* 8. Conversion Result Screen */}
        {stage === "completed" && result && (
          <div className="py-4 space-y-6 text-center">
            <div className="w-14 h-14 rounded-full bg-green-500/10 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-extrabold text-foreground">
                Conversion Complete
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {finalDownloadName}{" "}
                {result.newSize ? `(${formatFileSize(result.newSize)})` : ""}
              </p>
            </div>

            {/* Extracted Archive Files List (when unpacking a ZIP) */}
            {result.extractedFiles && result.extractedFiles.length > 0 && (
              <div className="text-left rounded-2xl border border-border overflow-hidden divide-y divide-border max-h-64 overflow-y-auto">
                {result.extractedFiles.map((ef, i) => (
                  <div
                    key={`${ef.name}-${i}`}
                    className="p-3 bg-muted/20 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-foreground truncate block">
                        {ef.name}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {formatFileSize(ef.size)}
                      </span>
                    </div>
                    <a
                      href={ef.url}
                      download={ef.name.split("/").pop() || ef.name}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground font-semibold text-[11px] hover:bg-primary/90 shrink-0"
                    >
                      <Download className="w-3 h-3" />
                      Save
                    </a>
                  </div>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {(!result.extractedFiles || result.extractedFiles.length <= 1) && (
                <a
                  href={result.url}
                  download={finalDownloadName}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
                >
                  <Download className="w-4 h-4" />
                  Download File
                </a>
              )}

              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-muted hover:bg-muted/80 border border-border text-foreground rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                Preview
              </button>

              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-muted hover:bg-muted/80 border border-border text-foreground rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Scan QR
              </button>

              <button
                type="button"
                onClick={resetAll}
                className="flex items-center gap-1.5 px-4 py-2.5 text-muted-foreground hover:text-foreground text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Convert Again
              </button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Modals */}
      {result && primaryFile && (
        <>
          <PreviewModal
            isOpen={previewOpen}
            onClose={() => setPreviewOpen(false)}
            fileName={finalDownloadName}
            fileUrl={result.url}
            format={finalFormat}
            fileSize={result.newSize}
          />
          <QrModal
            isOpen={qrOpen}
            onClose={() => setQrOpen(false)}
            fileName={finalDownloadName}
            fileUrl={result.url}
            fileSize={result.newSize}
          />
        </>
      )}
    </div>
  );
}

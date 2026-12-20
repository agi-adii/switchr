"use client";

import { ToolJsonLd } from "@/components/seo/json-ld";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { useEffect, useRef, useState } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  Crop,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Undo2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { formatFileSize } from "@/lib/registry";
import { saveHistoryItem } from "@/lib/history-store";
import {
  ASPECT_PRESETS,
  defaultFormatFor,
  drawTransformed,
  getInitialCrop,
  getTransformedSize,
  loadImageFile,
  moveCrop,
  releaseLoadedImage,
  renderCroppedImage,
  resizeCrop,
  type CropHandle,
  type CropOutputFormat,
  type CropRect,
  type LoadedImage,
  type Rotation,
  type TransformState,
} from "@/lib/converters/image-crop";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.heic,.heif";
const MAX_STAGE_HEIGHT = 520;
const DEFAULT_TRANSFORM: TransformState = { rotation: 0, flipH: false, flipV: false };

const ALL_HANDLES: CropHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const CORNER_HANDLES: CropHandle[] = ["nw", "ne", "se", "sw"];

const HANDLE_POSITION: Record<CropHandle, string> = {
  nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
  n: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
  ne: "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
  e: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
  se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
  s: "left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
  sw: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  w: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
};

const CROP_HOW_TO_STEPS = [
  {
    name: "Upload Your Photo",
    text: "Drop a JPG, PNG, WebP, GIF, BMP, AVIF or iPhone HEIC photo onto the editor, or click to choose one from your device.",
  },
  {
    name: "Crop, Rotate & Flip",
    text: "Pick a preset like Square, 16:9, Story or Passport, drag the crop box and its handles, and rotate or flip the image until it looks right.",
  },
  {
    name: "Export at Full Resolution",
    text: "Choose JPG, PNG or WebP and click Crop Image. The result is rendered from your original pixels and downloads instantly.",
  },
];

const CROP_FAQS = [
  {
    question: "Is my photo uploaded to a server when I crop it?",
    answer:
      "No. Cropping, rotating and flipping run entirely inside your browser using the HTML canvas. Your photo never leaves your device.",
  },
  {
    question: "Does cropping reduce the quality of my image?",
    answer:
      "The crop is rendered from the original full-resolution pixels, not the on-screen preview. PNG output is lossless; for JPG and WebP you control the quality.",
  },
  {
    question: "Can I crop a photo to an exact size like 1080 × 1080?",
    answer:
      "Yes. Type the width and height in pixels in the size fields, or choose the Square 1:1 preset and drag the box until it reads 1080 × 1080.",
  },
  {
    question: "Can I crop iPhone HEIC photos?",
    answer:
      "Yes. HEIC and HEIF photos are decoded locally in your browser and can be exported as JPG, PNG or WebP.",
  },
  {
    question: "Is there a passport photo preset?",
    answer:
      "Yes. The Passport 35×45 preset locks the crop box to the standard 35 mm × 45 mm proportion used by many countries.",
  },
  {
    question: "Is this image cropper free?",
    answer: "Yes, 100% free with no watermarks, no sign-up and no limits on how many images you crop.",
  },
];

interface DragState {
  mode: "move" | CropHandle;
  pointerX: number;
  pointerY: number;
  startCrop: CropRect;
}

interface CropResult {
  url: string;
  size: number;
  width: number;
  height: number;
  fileName: string;
}

export default function CropImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [transform, setTransform] = useState<TransformState>(DEFAULT_TRANSFORM);
  const [aspectId, setAspectId] = useState("free");
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 0, h: 0 });
  const [format, setFormat] = useState<CropOutputFormat>("png");
  const [quality, setQuality] = useState(0.92);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<CropResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [stageWidth, setStageWidth] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const loadedRef = useRef<LoadedImage | null>(null);

  const ratio = ASPECT_PRESETS.find((p) => p.id === aspectId)?.ratio ?? null;
  const full = loaded
    ? getTransformedSize(loaded.width, loaded.height, transform.rotation)
    : { width: 0, height: 0 };
  const scale =
    loaded && stageWidth > 0
      ? Math.min(stageWidth / full.width, MAX_STAGE_HEIGHT / full.height, 1)
      : 0;
  const displayW = Math.round(full.width * scale);
  const displayH = Math.round(full.height * scale);

  // Track the available editor width so the preview fits any screen size
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver((entries) => {
      setStageWidth(Math.floor(entries[0].contentRect.width));
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [loaded]);

  // Free the decoded image when leaving the page
  useEffect(() => () => releaseLoadedImage(loadedRef.current), []);

  // Redraw the on-screen preview whenever the image, transform or size changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loaded || displayW === 0 || displayH === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(displayW * dpr);
    canvas.height = Math.round(displayH * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, displayW, displayH);
    drawTransformed(ctx, loaded.image, displayW, displayH, transform);
  }, [loaded, transform, displayW, displayH]);

  const handleFile = async (incoming: File) => {
    const ext = incoming.name.split(".").pop()?.toLowerCase() || "";
    if (!incoming.type.startsWith("image/") && ext !== "heic" && ext !== "heif") {
      toast.error("Please choose an image file (JPG, PNG, WebP, HEIC...).");
      return;
    }
    setIsLoading(true);
    try {
      const next = await loadImageFile(incoming);
      releaseLoadedImage(loadedRef.current);
      loadedRef.current = next;
      setLoaded(next);
      setFile(incoming);
      setTransform(DEFAULT_TRANSFORM);
      setCrop(getInitialCrop(next.width, next.height, ratio));
      setFormat(defaultFormatFor(incoming));
      setResult(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open this image.");
    } finally {
      setIsLoading(false);
    }
  };

  const applyTransform = (next: TransformState) => {
    if (!loaded) return;
    const size = getTransformedSize(loaded.width, loaded.height, next.rotation);
    setTransform(next);
    setCrop(getInitialCrop(size.width, size.height, ratio));
    setResult(null);
  };

  const rotate = (delta: 90 | -90) => {
    const rotation = (((transform.rotation + delta) % 360) + 360) % 360;
    applyTransform({ ...transform, rotation: rotation as Rotation });
  };

  const flip = (axis: "h" | "v") => {
    // Mirror the crop box too, so it keeps framing the same part of the picture
    setTransform((t) => (axis === "h" ? { ...t, flipH: !t.flipH } : { ...t, flipV: !t.flipV }));
    setCrop((c) =>
      axis === "h"
        ? { ...c, x: full.width - c.x - c.w }
        : { ...c, y: full.height - c.y - c.h }
    );
    setResult(null);
  };

  const selectAspect = (id: string) => {
    setAspectId(id);
    const nextRatio = ASPECT_PRESETS.find((p) => p.id === id)?.ratio ?? null;
    if (loaded) setCrop(getInitialCrop(full.width, full.height, nextRatio));
    setResult(null);
  };

  const resetAll = () => {
    setAspectId("free");
    if (loaded) {
      setTransform(DEFAULT_TRANSFORM);
      setCrop(getInitialCrop(loaded.width, loaded.height, null));
    }
    setResult(null);
  };

  const removeImage = () => {
    releaseLoadedImage(loadedRef.current);
    loadedRef.current = null;
    setLoaded(null);
    setFile(null);
    setResult(null);
  };

  /** Set an exact output width or height in pixels (respecting a locked ratio). */
  const setExactSize = (dimension: "w" | "h", value: number) => {
    if (!loaded || !Number.isFinite(value) || value <= 0) return;
    setCrop((c) => {
      if (dimension === "w") {
        const dx = value - c.w;
        const dy = ratio ? value / ratio - c.h : 0;
        return resizeCrop(c, ratio ? "se" : "e", dx, dy, full.width, full.height, ratio);
      }
      const dy = value - c.h;
      const dx = ratio ? value * ratio - c.w : 0;
      return resizeCrop(c, ratio ? "se" : "s", dx, dy, full.width, full.height, ratio);
    });
    setResult(null);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, mode: DragState["mode"]) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode, pointerX: e.clientX, pointerY: e.clientY, startCrop: crop };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || scale === 0) return;
    const dx = (e.clientX - drag.pointerX) / scale;
    const dy = (e.clientY - drag.pointerY) / scale;
    setCrop(
      drag.mode === "move"
        ? moveCrop(drag.startCrop, dx, dy, full.width, full.height)
        : resizeCrop(drag.startCrop, drag.mode, dx, dy, full.width, full.height, ratio)
    );
    setResult(null);
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const onCropKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    setCrop((c) => moveCrop(c, move[0], move[1], full.width, full.height));
    setResult(null);
  };

  const handleCrop = async () => {
    if (!loaded || !file) return;
    setIsProcessing(true);
    try {
      const { blob, width, height } = await renderCroppedImage(
        loaded,
        transform,
        crop,
        format,
        quality
      );
      const baseName = file.name.replace(/\.[^/.]+$/, "") || "image";
      const fileName = `${baseName}-cropped.${format}`;
      const url = URL.createObjectURL(blob);
      setResult({ url, size: blob.size, width, height, fileName });

      saveHistoryItem({
        fileName,
        fromFormat: file.name.split(".").pop()?.toLowerCase() || "image",
        toFormat: format,
        originalSize: file.size,
        convertedSize: blob.size,
        downloadUrl: url,
        category: "image",
      });
      toast.success(`Cropped to ${width} × ${height} px`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to crop image.");
    } finally {
      setIsProcessing(false);
    }
  };

  const outputW = Math.round(crop.w);
  const outputH = Math.round(crop.h);
  const handles = ratio ? CORNER_HANDLES : ALL_HANDLES;

  const toolButton =
    "flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-muted/50 hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-50";

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <Breadcrumbs items={[{ label: "Tools", href: "/tools" }, { label: "Crop & Rotate Image" }]} />

      <div className="text-center space-y-2 mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 text-sky-600 text-xs font-bold mb-2">
          <Crop className="w-3.5 h-3.5" />
          Image Editor
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Crop &amp; Rotate Image
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto">
          Crop, rotate and flip photos with aspect presets. Exported at full resolution, entirely in
          your browser.
        </p>
      </div>

      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) void handleFile(picked);
            e.target.value = "";
          }}
        />

        {/* Upload area */}
        {!loaded && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleFile(dropped);
            }}
            className={`glass-dropzone rounded-2xl w-full aspect-[2.6/1] sm:aspect-[3.2/1] flex flex-col items-center justify-center p-6 cursor-pointer ${
              isDragging ? "glass-dropzone-active" : ""
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-foreground">
              {isLoading ? "Opening image..." : isDragging ? "Release to open" : "Drop your image here"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              or <span className="text-primary font-semibold underline">Choose Image</span> — JPG,
              PNG, WebP, HEIC and more
            </p>
          </div>
        )}

        {loaded && file && (
          <>
            {/* File bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground truncate">{file.name}</p>
                <p className="text-[11px] text-muted-foreground font-mono">
                  {loaded.width} × {loaded.height} px • {formatFileSize(file.size)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => fileInputRef.current?.click()} className={toolButton}>
                  <ImagePlus className="w-4 h-4" />
                  Change
                </button>
                <button
                  type="button"
                  onClick={removeImage}
                  className="px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>

            {/* Aspect presets */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-foreground">Aspect ratio</p>
              <div className="flex flex-wrap gap-2">
                {ASPECT_PRESETS.map((preset) => (
                  <button
                    type="button"
                    key={preset.id}
                    onClick={() => selectAspect(preset.id)}
                    aria-pressed={aspectId === preset.id}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border cursor-pointer ${
                      aspectId === preset.id
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-muted/50 border-border hover:bg-muted text-foreground"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Transform toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => rotate(-90)} className={toolButton} title="Rotate left 90°">
                <RotateCcw className="w-4 h-4" />
                Rotate left
              </button>
              <button type="button" onClick={() => rotate(90)} className={toolButton} title="Rotate right 90°">
                <RotateCw className="w-4 h-4" />
                Rotate right
              </button>
              <button type="button" onClick={() => flip("h")} aria-pressed={transform.flipH} className={toolButton}>
                <FlipHorizontal2 className="w-4 h-4" />
                Flip horizontal
              </button>
              <button type="button" onClick={() => flip("v")} aria-pressed={transform.flipV} className={toolButton}>
                <FlipVertical2 className="w-4 h-4" />
                Flip vertical
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
                Reset
              </button>
            </div>

            {/* Editor stage */}
            <div ref={stageRef} className="w-full flex justify-center rounded-2xl bg-muted/40 border border-border p-3">
              {scale > 0 && (
                <div
                  className="relative select-none overflow-hidden"
                  style={{ width: displayW, height: displayH, touchAction: "none" }}
                  onPointerMove={onPointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                >
                  <canvas
                    ref={canvasRef}
                    className="block"
                    style={{ width: displayW, height: displayH }}
                    aria-label="Image preview"
                  />

                  {/* Crop box: the huge shadow darkens everything outside it */}
                  <div
                    role="group"
                    aria-label={`Crop area ${outputW} by ${outputH} pixels. Use arrow keys to move.`}
                    tabIndex={0}
                    onKeyDown={onCropKeyDown}
                    onPointerDown={(e) => onPointerDown(e, "move")}
                    className="absolute border-2 border-white cursor-move outline-none focus-visible:border-primary"
                    style={{
                      left: crop.x * scale,
                      top: crop.y * scale,
                      width: crop.w * scale,
                      height: crop.h * scale,
                      boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.55)",
                    }}
                  >
                    {/* Rule-of-thirds guides */}
                    <div className="pointer-events-none absolute inset-0">
                      <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/40" />
                      <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/40" />
                      <div className="absolute top-1/3 left-0 right-0 h-px bg-white/40" />
                      <div className="absolute top-2/3 left-0 right-0 h-px bg-white/40" />
                    </div>

                    {handles.map((handle) => (
                      <div
                        key={handle}
                        data-handle={handle}
                        onPointerDown={(e) => onPointerDown(e, handle)}
                        className={`absolute w-3.5 h-3.5 rounded-sm bg-white border border-slate-400 shadow ${HANDLE_POSITION[handle]}`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Output settings */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-bold text-foreground">Crop size (px)</p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={full.width}
                    value={outputW}
                    onChange={(e) => setExactSize("w", Number(e.target.value))}
                    aria-label="Crop width in pixels"
                    className="w-24 bg-muted px-3 py-1.5 rounded-lg border border-border text-xs font-semibold font-mono focus:outline-none"
                  />
                  <span className="text-xs text-muted-foreground">×</span>
                  <input
                    type="number"
                    min={1}
                    max={full.height}
                    value={outputH}
                    onChange={(e) => setExactSize("h", Number(e.target.value))}
                    aria-label="Crop height in pixels"
                    className="w-24 bg-muted px-3 py-1.5 rounded-lg border border-border text-xs font-semibold font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-foreground">Save as</p>
                <div className="flex flex-wrap items-center gap-2">
                  {(["jpg", "png", "webp"] as CropOutputFormat[]).map((fmt) => (
                    <button
                      type="button"
                      key={fmt}
                      onClick={() => {
                        setFormat(fmt);
                        setResult(null);
                      }}
                      aria-pressed={format === fmt}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors border cursor-pointer ${
                        format === fmt
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-muted/50 border-border hover:bg-muted text-foreground"
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
                {format !== "png" && (
                  <label className="flex items-center gap-3 text-xs text-muted-foreground">
                    Quality
                    <input
                      type="range"
                      min={0.5}
                      max={1}
                      step={0.01}
                      value={quality}
                      onChange={(e) => {
                        setQuality(Number(e.target.value));
                        setResult(null);
                      }}
                      className="flex-1 accent-primary"
                    />
                    <span className="font-mono w-9 text-right">{Math.round(quality * 100)}%</span>
                  </label>
                )}
              </div>
            </div>

            {/* Action / result */}
            {!result ? (
              <button
                type="button"
                onClick={handleCrop}
                disabled={isProcessing}
                className="w-full py-3 px-4 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors shadow-md shadow-primary/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Crop className="w-4 h-4" />
                {isProcessing ? "Cropping..." : `Crop Image (${outputW} × ${outputH})`}
              </button>
            ) : (
              <div className="rounded-2xl border border-border bg-muted/30 p-4 flex flex-col sm:flex-row items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img
                  src={result.url}
                  alt="Cropped result"
                  className="max-h-32 max-w-[12rem] rounded-lg border border-border object-contain bg-white"
                />
                <div className="flex-1 min-w-0 text-center sm:text-left">
                  <p className="text-sm font-bold text-foreground truncate">{result.fileName}</p>
                  <p className="text-[11px] text-muted-foreground font-mono">
                    {result.width} × {result.height} px • {formatFileSize(result.size)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={result.url}
                    download={result.fileName}
                    className="flex items-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Edit again
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Search Engine Rich Snippet JSON-LD & SEO Content ── */}
      <ToolJsonLd
        name="Free Online Image Cropper — Crop, Rotate & Flip"
        description="Crop, rotate and flip JPG, PNG, WebP and HEIC photos in your browser with aspect presets and full-resolution export. Nothing is uploaded."
        url="/tools/crop"
        category="MultimediaApplication"
        features={[
          "Free-form and fixed aspect ratio cropping",
          "Square, 4:5, 16:9, 9:16 story and passport presets",
          "Rotate 90° and flip horizontally or vertically",
          "Exact pixel crop size input",
          "Full-resolution JPG, PNG and WebP export",
          "100% in-browser processing with zero uploads",
        ]}
        howTo={CROP_HOW_TO_STEPS}
        faqs={CROP_FAQS}
        breadcrumbs={[
          { name: "Home", url: "/" },
          { name: "Tools", url: "/tools" },
          { name: "Crop & Rotate Image", url: "/tools/crop" },
        ]}
      />

      <ToolSeoContent
        toolName="Switchr Crop & Rotate"
        badge="100% In-Browser & Private"
        heading="Free Online Image Cropper – Crop, Rotate & Flip Photos"
        subheading="Frame your photos perfectly with aspect presets, exact pixel sizes and lossless rotation, without uploading anything."
        overviewParagraphs={[
          "Switchr's Crop & Rotate tool lets you trim photos to the perfect frame for profile pictures, Instagram posts, YouTube thumbnails, stories or official passport photos. Choose a preset ratio or crop freely, then rotate and mirror the image in one click.",
          "Everything runs locally in your browser tab. The final image is rendered from your original full-resolution pixels, so your crops stay sharp and your private photos never touch a server.",
        ]}
        steps={CROP_HOW_TO_STEPS}
        faqs={CROP_FAQS}
        relatedLinks={[
          { label: "Resize Image", href: "/convert/images?mode=resize", desc: "Scale photos to exact pixel dimensions." },
          { label: "AI Photo Enhancer", href: "/tools/enhance", desc: "Upscale and sharpen photos with AI.", badge: "AI" },
          { label: "Image Converter", href: "/convert/images", desc: "Convert JPG, PNG, WebP and HEIC photos." },
          { label: "Compress Images", href: "/compress", desc: "Shrink photo file sizes without visible loss." },
          { label: "Image to PDF", href: "/pdf-tools?tab=images", desc: "Combine photos into a single PDF." },
          { label: "All File Tools", href: "/tools", desc: "Browse every free in-browser utility." },
        ]}
      />
    </div>
  );
}

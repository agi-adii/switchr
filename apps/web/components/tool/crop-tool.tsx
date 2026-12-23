"use client";

import { useEffect, useRef, useState } from "react";
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Undo2 } from "lucide-react";
import { ChoiceField, SliderField, inputClass } from "@/components/tool/fields";
import { ToolWorkspace } from "@/components/tool/workspace";
import { buttonClass } from "@/components/ui/button";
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
import { ToolError } from "@/lib/tool-errors";
import { cn } from "@/lib/utils";

const MAX_STAGE_HEIGHT = 520;
const UPRIGHT: TransformState = { rotation: 0, flipH: false, flipV: false };

const CORNERS: CropHandle[] = ["nw", "ne", "se", "sw"];
const ALL_HANDLES: CropHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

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

/** One opened photo with everything the visitor has set for it. */
interface Session {
  file: File;
  loaded: LoadedImage;
  transform: TransformState;
  aspectId: string;
  crop: CropRect;
  format: CropOutputFormat;
  quality: number;
}

const ratioOf = (aspectId: string) => ASPECT_PRESETS.find((p) => p.id === aspectId)?.ratio ?? null;

export function CropTool() {
  const [session, setSession] = useState<Session>();
  const image = useRef<LoadedImage>(undefined);
  useEffect(() => () => releaseLoadedImage(image.current ?? null), []);

  return (
    <ToolWorkspace
      href="/tools/crop"
      accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.heic,.heif"
      noun="photo"
      mode="one"
      actionLabel="Crop image"
      busyLabel="Cropping your image"
      againLabel="Crop another"
      options={([file]) => (
        <Editor
          file={file}
          session={session?.file === file ? session : undefined}
          onOpen={(next) => {
            releaseLoadedImage(image.current ?? null);
            image.current = next.loaded;
            setSession(next);
          }}
          onChange={(patch) => setSession((s) => s && { ...s, ...patch })}
        />
      )}
      run={async ([file]) => {
        if (session?.file !== file) {
          throw new ToolError("damaged", "This photo couldn't be opened. Try another copy of it.");
        }
        const { blob } = await renderCroppedImage(
          session.loaded,
          session.transform,
          session.crop,
          session.format,
          session.quality
        );
        return { blob, name: `${file.name.replace(/\.[^/.]+$/, "") || "image"}-cropped.${session.format}` };
      }}
    />
  );
}

function Editor({
  file,
  session,
  onOpen,
  onChange,
}: {
  file: File;
  session?: Session;
  onOpen: (session: Session) => void;
  onChange: (patch: Partial<Session>) => void;
}) {
  const [error, setError] = useState(false);
  const open = useRef(onOpen);
  useEffect(() => {
    open.current = onOpen;
  });

  const isOpen = session !== undefined;
  useEffect(() => {
    if (isOpen) return;
    let current = true;
    loadImageFile(file).then(
      (loaded) => {
        if (!current) return releaseLoadedImage(loaded);
        setError(false);
        open.current({
          file,
          loaded,
          transform: UPRIGHT,
          aspectId: "free",
          crop: getInitialCrop(loaded.width, loaded.height, null),
          format: defaultFormatFor(file),
          quality: 0.92,
        });
      },
      () => current && setError(true)
    );
    return () => {
      current = false;
    };
  }, [file, isOpen]);

  if (error) return <p role="alert">This photo couldn&apos;t be opened. It may be damaged. Try another copy of it.</p>;
  if (!session) return <p className="py-16 text-center text-sm text-muted-foreground">Opening your photo…</p>;
  return <CropEditor session={session} onChange={onChange} />;
}

function CropEditor({ session, onChange }: { session: Session; onChange: (patch: Partial<Session>) => void }) {
  const { loaded, transform, aspectId, crop, format, quality } = session;
  const [stageWidth, setStageWidth] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ mode: "move" | CropHandle; x: number; y: number; crop: CropRect }>(undefined);

  const ratio = ratioOf(aspectId);
  const full = getTransformedSize(loaded.width, loaded.height, transform.rotation);
  const scale = stageWidth > 0 ? Math.min(stageWidth / full.width, MAX_STAGE_HEIGHT / full.height, 1) : 0;
  const width = Math.round(full.width * scale);
  const height = Math.round(full.height * scale);

  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => setStageWidth(Math.floor(entry.contentRect.width)));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!canvas.current || !ctx || width === 0 || height === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.current.width = Math.round(width * dpr);
    canvas.current.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = "high";
    drawTransformed(ctx, loaded.image, width, height, transform);
  }, [loaded, transform, width, height]);

  const rotate = (delta: number) => {
    const next = { ...transform, rotation: ((transform.rotation + delta + 360) % 360) as Rotation };
    const size = getTransformedSize(loaded.width, loaded.height, next.rotation);
    onChange({ transform: next, crop: getInitialCrop(size.width, size.height, ratio) });
  };

  // The crop box is mirrored too, so it keeps framing the same part of the picture.
  const flip = (axis: "h" | "v") =>
    onChange(
      axis === "h"
        ? { transform: { ...transform, flipH: !transform.flipH }, crop: { ...crop, x: full.width - crop.x - crop.w } }
        : { transform: { ...transform, flipV: !transform.flipV }, crop: { ...crop, y: full.height - crop.y - crop.h } }
    );

  const setSize = (side: "w" | "h", value: number) => {
    const dx = side === "w" ? value - crop.w : ratio ? value * ratio - crop.w : 0;
    const dy = side === "h" ? value - crop.h : ratio ? value / ratio - crop.h : 0;
    const handle = ratio ? "se" : side === "w" ? "e" : "s";
    // Growing past the edge moves the box back first, so the size that was typed fits if it can.
    const room = moveCrop(
      { ...crop, w: Math.min(full.width, Math.max(crop.w, crop.w + dx)), h: Math.min(full.height, Math.max(crop.h, crop.h + dy)) },
      0,
      0,
      full.width,
      full.height
    );
    onChange({ crop: resizeCrop({ ...crop, x: room.x, y: room.y }, handle, dx, dy, full.width, full.height, ratio) });
  };

  const startDrag = (e: React.PointerEvent<HTMLElement>, mode: "move" | CropHandle) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, x: e.clientX, y: e.clientY, crop };
  };
  const moveDrag = (e: React.PointerEvent) => {
    if (!drag.current || scale === 0) return;
    const { mode, x, y, crop: start } = drag.current;
    const dx = (e.clientX - x) / scale;
    const dy = (e.clientY - y) / scale;
    onChange({
      crop:
        mode === "move"
          ? moveCrop(start, dx, dy, full.width, full.height)
          : resizeCrop(start, mode, dx, dy, full.width, full.height, ratio),
    });
  };
  const endDrag = () => {
    drag.current = undefined;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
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
    onChange({ crop: moveCrop(crop, move[0], move[1], full.width, full.height) });
  };

  const outWidth = Math.round(crop.w);
  const outHeight = Math.round(crop.h);
  const tools = [
    { label: "Rotate left", icon: RotateCcw, onClick: () => rotate(-90) },
    { label: "Rotate right", icon: RotateCw, onClick: () => rotate(90) },
    { label: "Flip sideways", icon: FlipHorizontal2, onClick: () => flip("h") },
    { label: "Flip upside down", icon: FlipVertical2, onClick: () => flip("v") },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {tools.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            aria-label={label}
            className={buttonClass({ className: "max-sm:w-11 max-sm:px-0" })}
          >
            <Icon className="h-4 w-4" />
            <span className="max-sm:hidden">{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() =>
            onChange({ transform: UPRIGHT, aspectId: "free", crop: getInitialCrop(loaded.width, loaded.height, null) })
          }
          className={buttonClass({ variant: "quiet" })}
        >
          <Undo2 className="h-4 w-4" /> Start over
        </button>
      </div>

      <div className="rounded-card border border-border bg-muted p-4">
        <div ref={stage} className="flex justify-center">
          {scale > 0 && (
            <div
              className="relative touch-none select-none overflow-hidden"
              style={{ width, height }}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <canvas ref={canvas} className="block" style={{ width, height }} aria-hidden />
              {/* The oversized shadow darkens everything outside the box. */}
              <div
                role="group"
                aria-label={`Crop area, ${outWidth} by ${outHeight} pixels. Use the arrow keys to move it.`}
                tabIndex={0}
                onKeyDown={onKeyDown}
                onPointerDown={(e) => startDrag(e, "move")}
                className="absolute cursor-move border-2 border-white outline-none focus-visible:border-primary"
                style={{
                  left: crop.x * scale,
                  top: crop.y * scale,
                  width: crop.w * scale,
                  height: crop.h * scale,
                  boxShadow: "0 0 0 9999px rgb(15 23 42 / 0.6)",
                }}
              >
                <div className="pointer-events-none absolute inset-y-0 left-1/3 w-1/3 border-x border-white/40" />
                <div className="pointer-events-none absolute inset-x-0 top-1/3 h-1/3 border-y border-white/40" />
                {(ratio ? CORNERS : ALL_HANDLES).map((handle) => (
                  <div
                    key={handle}
                    onPointerDown={(e) => startDrag(e, handle)}
                    className={cn(
                      "absolute flex h-7 w-7 items-center justify-center pointer-coarse:h-11 pointer-coarse:w-11",
                      HANDLE_POSITION[handle]
                    )}
                  >
                    <span className="h-3.5 w-3.5 rounded-sm border border-neutral-500 bg-white" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ChoiceField
        label="Shape"
        value={aspectId}
        choices={ASPECT_PRESETS.map(({ id, label }) => ({ value: id, label }))}
        onChange={(id) => onChange({ aspectId: id, crop: getInitialCrop(full.width, full.height, ratioOf(id)) })}
      />

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Exact size in pixels</legend>
        <div className="flex items-end gap-3">
          <PixelInput label="Width" value={outWidth} onCommit={(value) => setSize("w", value)} />
          <PixelInput label="Height" value={outHeight} onCommit={(value) => setSize("h", value)} />
        </div>
      </fieldset>

      <ChoiceField
        label="Save as"
        value={format}
        choices={[
          { value: "jpg", label: "JPG" },
          { value: "png", label: "PNG" },
          { value: "webp", label: "WebP" },
        ]}
        onChange={(next) => onChange({ format: next })}
      />
      {format !== "png" && (
        <SliderField
          label="Quality"
          low="Smaller file"
          high="Clearer picture"
          min={50}
          max={100}
          step={1}
          value={Math.round(quality * 100)}
          onChange={(value) => onChange({ quality: value / 100 })}
        />
      )}
    </>
  );
}

/** Applies the number on Enter or when leaving the box, so half-typed sizes don't move the crop. */
function PixelInput({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string>();
  const commit = () => {
    const number = Math.round(Number(draft));
    if (draft && number > 0 && number !== value) onCommit(number);
    setDraft(undefined);
  };
  return (
    <label className="w-28 text-sm text-muted-foreground">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className={cn(inputClass, "mt-1")}
      />
    </label>
  );
}

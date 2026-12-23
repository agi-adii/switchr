"use client";

import { useEffect, useRef, useState } from "react";
import { Undo2, Wand2 } from "lucide-react";
import { BeforeAfter } from "@/components/tool/before-after";
import { ChoiceField, SliderField } from "@/components/tool/fields";
import { ToolWorkspace } from "@/components/tool/workspace";
import { buttonClass } from "@/components/ui/button";
import {
  DEFAULT_SETTINGS,
  ENHANCE_PRESETS,
  MAX_UPSCALE_PIXELS,
  autoCalibrateImage,
  decodeHeicBlob,
  enhanceImageFile,
  isHeicFormat,
  type EnhanceSettings,
} from "@/lib/enhancer/photo-enhancer";
import { ToolError } from "@/lib/tool-errors";

/** The preview works on a copy this wide at most, so moving a slider shows its effect quickly. */
const PREVIEW_SIZE = 1100;

const LOOKS = [
  { value: "magic", label: "Automatic", hint: "Balanced light and colour" },
  { value: "portrait", label: "Portrait", hint: "Softer skin, less grain" },
  { value: "hdr", label: "Landscape", hint: "Richer skies and detail" },
  { value: "night", label: "Night", hint: "Brighter shadows, less noise" },
  { value: "sharp", label: "Sharp", hint: "Crisper edges" },
  { value: "custom", label: "No change", hint: "Only make it bigger, or adjust it yourself" },
];

type Dial = Exclude<
  keyof EnhanceSettings,
  "preset" | "scale" | "upscaleMethod" | "outputFormat"
>;

const DIALS: { title: string; dials: { key: Dial; label: string; from?: number }[] }[] = [
  {
    title: "Light",
    dials: [
      { key: "exposure", label: "Brightness" },
      { key: "contrast", label: "Contrast" },
      { key: "highlights", label: "Bright areas" },
      { key: "shadows", label: "Dark areas" },
      { key: "whites", label: "Whites" },
      { key: "blacks", label: "Blacks" },
    ],
  },
  {
    title: "Colour",
    dials: [
      { key: "temperature", label: "Warmth" },
      { key: "tint", label: "Green to pink" },
      { key: "vibrance", label: "Vibrance" },
      { key: "saturation", label: "Saturation" },
    ],
  },
  {
    title: "Detail",
    dials: [
      { key: "clarity", label: "Texture", from: 0 },
      { key: "sharpness", label: "Sharpness", from: 0 },
      { key: "dehaze", label: "Haze removal" },
      { key: "denoise", label: "Noise removal", from: 0 },
    ],
  },
];

interface Photo {
  file: File;
  /** The photo in a format every browser can draw (HEIC is decoded first). */
  source: Blob;
  url: string;
  width: number;
  height: number;
  small: Blob;
}

async function openPhoto(file: File): Promise<Photo> {
  const source = (await isHeicFormat(file, file.name)) ? await decodeHeicBlob(file) : file;
  const bitmap = await createImageBitmap(source);
  const { width, height } = bitmap;
  const scale = Math.min(1, PREVIEW_SIZE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!small) throw new Error("Failed to load image");
  return { file, source, url: URL.createObjectURL(source), width, height, small };
}

export function EnhanceTool() {
  const [photo, setPhoto] = useState<Photo>();
  const [settings, setSettings] = useState<EnhanceSettings>(ENHANCE_PRESETS.magic);
  const [scale, setScale] = useState<1 | 2 | 4>(1);
  const [method, setMethod] = useState<"real-esrgan" | "bicubic">("real-esrgan");
  const [format, setFormat] = useState<"jpg" | "png" | "webp">("jpg");
  const url = useRef<string>(undefined);
  useEffect(() => () => URL.revokeObjectURL(url.current ?? ""), []);

  return (
    <ToolWorkspace
      href="/tools/enhance"
      accept="image/jpeg,image/png,image/webp,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.bmp,.avif,.heic,.heif"
      noun="photo"
      mode="one"
      actionLabel={scale > 1 ? `Enhance and enlarge ${scale}×` : "Enhance photo"}
      busyLabel={scale > 1 ? "Enlarging your photo" : "Enhancing your photo"}
      againLabel="Enhance another"
      options={([file]) => (
        <Editor
          key={`${file.name}-${file.lastModified}-${file.size}`}
          file={file}
          photo={photo?.file === file ? photo : undefined}
          onOpen={(next) => {
            URL.revokeObjectURL(url.current ?? "");
            url.current = next.url;
            setPhoto(next);
          }}
          settings={settings}
          onSettings={setSettings}
        >
          {(opened) => {
            const tooBig = opened.width * opened.height > MAX_UPSCALE_PIXELS;
            return (
              <>
                {tooBig ? (
                  <p className="text-sm text-muted-foreground">
                    This photo is already large ({opened.width} × {opened.height} pixels), so enlarging is off. It would
                    need more memory than a browser allows.
                  </p>
                ) : (
                  <ChoiceField
                    label="Size"
                    value={scale}
                    choices={([1, 2, 4] as const).map((value) => ({
                      value,
                      label: value === 1 ? "Keep size" : `${value}× larger`,
                      hint: `${opened.width * value} × ${opened.height * value} pixels`,
                    }))}
                    onChange={setScale}
                  />
                )}
                {scale > 1 && !tooBig && (
                  <ChoiceField
                    label="How to enlarge"
                    value={method}
                    choices={[
                      { value: "real-esrgan", label: "AI", hint: "Adds detail. Can take minutes" },
                      { value: "bicubic", label: "Quick", hint: "Plain resizing, a few seconds" },
                    ]}
                    onChange={setMethod}
                  />
                )}
                <ChoiceField
                  label="Save as"
                  value={format}
                  choices={[
                    { value: "jpg", label: "JPG" },
                    { value: "png", label: "PNG" },
                    { value: "webp", label: "WebP" },
                  ]}
                  onChange={setFormat}
                />
              </>
            );
          }}
        </Editor>
      )}
      run={async ([file], { onProgress, signal }) => {
        if (photo?.file !== file) {
          throw new ToolError("damaged", "This photo couldn't be opened. Try another copy of it.");
        }
        const enlarge = photo.width * photo.height > MAX_UPSCALE_PIXELS ? 1 : scale;
        const { blob } = await enhanceImageFile(
          photo.source,
          { ...settings, scale: enlarge, upscaleMethod: method, outputFormat: format },
          (value) => {
            if (signal?.aborted) throw new ToolError("cancelled", "Cancelled.");
            onProgress?.(value);
          }
        );
        const base = file.name.replace(/\.[^/.]+$/, "") || "photo";
        return { blob, name: `${base}-enhanced${enlarge > 1 ? `-${enlarge}x` : ""}.${format}` };
      }}
      resultView={({ blob }) => photo && <ResultCompare before={photo.url} after={blob} />}
    />
  );
}

function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

function ResultCompare({ before, after }: { before: string; after: Blob }) {
  const url = useObjectUrl(after);
  return url ? <BeforeAfter before={before} after={url} /> : null;
}

function Editor({
  file,
  photo,
  onOpen,
  settings,
  onSettings,
  children,
}: {
  file: File;
  photo?: Photo;
  onOpen: (photo: Photo) => void;
  settings: EnhanceSettings;
  onSettings: (settings: EnhanceSettings) => void;
  children: (photo: Photo) => React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<Blob>();
  const before = useObjectUrl(photo?.small);
  const after = useObjectUrl(preview);
  const open = useRef(onOpen);
  useEffect(() => {
    open.current = onOpen;
  });

  const isOpen = photo !== undefined;
  useEffect(() => {
    if (isOpen) return;
    let current = true;
    openPhoto(file).then(
      (next) => (current ? open.current(next) : URL.revokeObjectURL(next.url)),
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [file, isOpen]);

  const small = photo?.small;
  useEffect(() => {
    if (!small) return;
    let current = true;
    const timer = setTimeout(async () => {
      const { blob } = await enhanceImageFile(small, { ...settings, scale: 1, outputFormat: "jpg" });
      if (current) setPreview(blob);
    }, 120);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [small, settings]);

  if (failed) return <p role="alert">This photo couldn&apos;t be opened. It may be damaged. Try another copy of it.</p>;
  if (!photo || !before) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Opening your photo…</p>;
  }

  const adjust = (patch: Partial<EnhanceSettings>) => onSettings({ ...settings, ...patch, preset: "custom" });
  const autoAdjust = async () => {
    const bitmap = await createImageBitmap(photo.small);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(bitmap, 0, 0);
    onSettings({ ...autoCalibrateImage(ctx.getImageData(0, 0, bitmap.width, bitmap.height)), preset: "custom" });
  };
  const untouched = DIALS.every(({ dials }) => dials.every(({ key }) => settings[key] === 0));

  return (
    <>
      <BeforeAfter before={before} after={after ?? before} />

      <ChoiceField
        label="Look"
        value={settings.preset === "custom" && !untouched ? "" : settings.preset}
        choices={LOOKS}
        onChange={(preset) => onSettings(ENHANCE_PRESETS[preset])}
      />

      <details className="rounded-card border border-border">
        <summary className="flex min-h-11 items-center px-4 text-sm font-medium">Adjust it yourself</summary>
        <div className="space-y-6 border-t border-border p-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void autoAdjust()} className={buttonClass()}>
              <Wand2 className="h-4 w-4" /> Set from this photo
            </button>
            <button
              type="button"
              onClick={() => onSettings(DEFAULT_SETTINGS)}
              className={buttonClass({ variant: "quiet" })}
            >
              <Undo2 className="h-4 w-4" /> Reset
            </button>
          </div>
          <SliderField
            label="Overall strength"
            min={10}
            max={100}
            value={settings.strength}
            onChange={(strength) => onSettings({ ...settings, strength })}
          />
          {DIALS.map(({ title, dials }) => (
            <fieldset key={title}>
              <legend className="type-h3 mb-2">{title}</legend>
              <div className="grid gap-x-6 sm:grid-cols-2">
                {dials.map(({ key, label, from = -100 }) => (
                  <SliderField
                    key={key}
                    label={label}
                    min={from}
                    max={100}
                    step={1}
                    unit=""
                    value={settings[key]}
                    onChange={(value) => adjust({ [key]: value })}
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </details>

      {children(photo)}
    </>
  );
}

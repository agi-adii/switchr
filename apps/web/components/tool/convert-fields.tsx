"use client";

import { CheckField, ChoiceField, TextField, type Choice } from "@/components/tool/fields";
import type { ConvertOptions, VideoPreset } from "@/lib/convert";
import { kindOfFile } from "@/lib/file-types";

const FORMAT_LABELS: Record<string, string> = {
  same: "Same as original",
  webp: "WebP",
  webm: "WebM",
  docx: "Word",
  txt: "Plain text",
  html: "Web page",
  gif: "GIF",
};

export const formatLabel = (format: string) => FORMAT_LABELS[format] ?? format.toUpperCase();

const VIDEO_QUALITY: Choice<VideoPreset>[] = [
  { value: "original", label: "Best quality", hint: "Largest file" },
  { value: "balanced", label: "Balanced", hint: "Good quality, smaller file" },
  { value: "small", label: "Small file", hint: "Some loss of detail" },
  { value: "mobile", label: "For phones", hint: "At most 720 pixels wide" },
];

const GIF_SIZES: Choice<ConvertOptions["gif"]["preset"]>[] = [
  { value: "small", label: "Small", hint: "360 pixels wide" },
  { value: "balanced", label: "Medium", hint: "480 pixels wide" },
  { value: "high", label: "Large", hint: "640 pixels wide" },
  { value: "original", label: "Extra large", hint: "Up to 1280 pixels, big files" },
];

const BITRATES: Choice<string>[] = [
  { value: "320k", label: "Best (320 kbps)" },
  { value: "192k", label: "Good (192 kbps)" },
  { value: "128k", label: "Small (128 kbps)" },
];

const SAMPLE_RATES: Choice<string>[] = [
  { value: "", label: "Same as original" },
  { value: "44100", label: "44.1 kHz" },
  { value: "48000", label: "48 kHz" },
];

const PAGE_SHARPNESS: Choice<number>[] = [
  { value: 1, label: "Small", hint: "72 DPI, for thumbnails" },
  { value: 1.5, label: "Medium", hint: "108 DPI, for screens" },
  { value: 2, label: "Sharp", hint: "144 DPI, for reading and small prints" },
];

const PICTURES = new Set(["jpg", "png", "webp"]);

export function PageRangeField({
  range,
  onChange,
  allLabel,
  someLabel = "Only some pages",
}: {
  range: string | null;
  onChange: (range: string | null) => void;
  allLabel: string;
  someLabel?: string;
}) {
  return (
    <div className="space-y-4">
      <ChoiceField
        label="Pages"
        value={range === null ? "all" : "some"}
        choices={[
          { value: "some", label: someLabel },
          { value: "all", label: allLabel },
        ]}
        onChange={(value) => onChange(value === "all" ? null : "")}
      />
      {range !== null && (
        <TextField
          label="Page numbers"
          placeholder="1-3, 5"
          hint="Use commas and dashes, for example 1-3, 5."
          value={range}
          onChange={onChange}
          className="max-w-xs"
        />
      )}
    </div>
  );
}

/** The format picker, plus the settings that matter for the chosen format. */
export function ConvertFields({
  files,
  targets,
  target,
  onTarget,
  options,
  onOptions,
  detailed,
  resize,
}: {
  files: File[];
  targets: string[];
  target: string;
  onTarget: (target: string) => void;
  options: ConvertOptions;
  onOptions: (options: ConvertOptions) => void;
  /** Show every setting. The single-purpose pages only show the ones most people need. */
  detailed?: boolean;
  resize?: boolean;
}) {
  const kind = files[0] ? kindOfFile(files[0].name) : undefined;
  const set = (patch: Partial<ConvertOptions>) => onOptions({ ...options, ...patch });
  const pixels = (value: string) => {
    const number = Math.round(Number(value));
    return number > 0 ? Math.min(number, 16_000) : undefined;
  };

  return (
    <>
      {targets.length > 1 && (
        <ChoiceField
          label={resize ? "Save as" : "Convert to"}
          value={target}
          choices={targets.map((format) => ({ value: format, label: formatLabel(format) }))}
          onChange={onTarget}
        />
      )}

      {resize && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">New size</legend>
          <div className="flex gap-3">
            <TextField
              label="Width (px)"
              type="number"
              inputMode="numeric"
              min={1}
              value={options.image.width?.toString() ?? ""}
              onChange={(value) => set({ image: { ...options.image, width: pixels(value) } })}
              className="w-36"
            />
            <TextField
              label="Height (px)"
              type="number"
              inputMode="numeric"
              min={1}
              value={options.image.height?.toString() ?? ""}
              onChange={(value) => set({ image: { ...options.image, height: pixels(value) } })}
              className="w-36"
            />
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Fill in one or both. The photo keeps its shape and fits inside this size.
          </p>
        </fieldset>
      )}

      {kind === "image" && target === "pdf" && files.length > 1 && (
        <p className="text-sm text-muted-foreground">
          Each picture becomes its own PDF. To put them all in one file, use Images to PDF.
        </p>
      )}

      {kind === "pdf" && PICTURES.has(target) && (
        <>
          <PageRangeField
            range={options.pages.range}
            onChange={(range) => set({ pages: { ...options.pages, range } })}
            allLabel="Every page"
          />
          {detailed && (
            <ChoiceField
              label="Sharpness"
              value={options.pages.scale}
              choices={PAGE_SHARPNESS}
              onChange={(scale) => set({ pages: { ...options.pages, scale } })}
            />
          )}
        </>
      )}

      {kind === "video" && target === "gif" && (
        <>
          <ChoiceField
            label="Size"
            value={options.gif.preset}
            choices={GIF_SIZES}
            onChange={(preset) => set({ gif: { ...options.gif, preset } })}
          />
          <ChoiceField
            label="Length"
            value={options.gif.maxDuration}
            choices={[5, 10, 15, 20].map((value) => ({ value, label: `First ${value} seconds` }))}
            onChange={(maxDuration) => set({ gif: { ...options.gif, maxDuration } })}
          />
          <CheckField
            label="Repeat forever"
            checked={options.gif.loop}
            onChange={(loop) => set({ gif: { ...options.gif, loop } })}
          />
        </>
      )}

      {kind === "video" && (target === "mp4" || target === "mov" || target === "mkv") && (
        <ChoiceField
          label="Quality"
          value={options.videoPreset}
          choices={VIDEO_QUALITY}
          onChange={(videoPreset) => set({ videoPreset })}
        />
      )}

      {detailed && ["mp3", "aac", "ogg", "m4a"].includes(target) && (
        <ChoiceField
          label="Sound quality"
          value={options.audio.bitrate}
          choices={BITRATES}
          onChange={(bitrate) => set({ audio: { ...options.audio, bitrate } })}
        />
      )}
      {detailed && kind === "audio" && (
        <ChoiceField
          label="Sample rate"
          value={options.audio.sampleRate}
          choices={SAMPLE_RATES}
          onChange={(sampleRate) => set({ audio: { ...options.audio, sampleRate } })}
        />
      )}
    </>
  );
}

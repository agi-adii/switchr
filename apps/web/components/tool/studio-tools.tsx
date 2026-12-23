"use client";

import { Suspense, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ConvertFields, formatLabel } from "@/components/tool/convert-fields";
import { ChoiceField, SliderField } from "@/components/tool/fields";
import { ToolWorkspace, type PasteOption } from "@/components/tool/workspace";
import { DEFAULT_CONVERT_OPTIONS, UNTITLED, compressImage, convertFiles } from "@/lib/convert";
import { extensionOf } from "@/lib/file-types";
import { cn } from "@/lib/utils";

/** The tools that handle many formats on one page. */

export type StudioId = "images" | "video" | "audio" | "documents" | "data";

interface Studio {
  accept: string;
  noun: string;
  targets: (ext: string) => string[];
  detailed?: boolean;
  paste?: PasteOption;
}

const IMAGE_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/svg+xml,image/bmp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.svg,.bmp,.gif";

/** Guesses what was pasted from its first character. */
const pastedType = (text: string) => {
  const start = text.trimStart()[0];
  return start === "{" || start === "[" ? "json" : start === "<" ? "xml" : "csv";
};

const STUDIOS: Record<StudioId, Studio> = {
  images: {
    accept: IMAGE_TYPES,
    noun: "images",
    targets: () => ["jpg", "png", "webp", "pdf", "bmp", "gif", "ico"],
  },
  video: {
    accept: "video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.mp4,.m4v,.mov,.webm,.mkv,.avi",
    noun: "videos",
    detailed: true,
    targets: () => ["mp4", "webm", "mov", "mkv", "gif", "mp3", "wav"],
  },
  audio: {
    accept:
      "audio/mpeg,audio/wav,audio/x-wav,audio/flac,audio/aac,audio/ogg,audio/mp4,audio/x-m4a,.mp3,.wav,.flac,.aac,.ogg,.oga,.opus,.m4a",
    noun: "audio files",
    detailed: true,
    targets: () => ["mp3", "wav", "m4a", "aac", "ogg", "flac"],
  },
  documents: {
    accept: ".docx,.pptx,.ppt,.ppsx,.potx,.pdf,.html,.htm,.txt,.md",
    noun: "documents",
    targets: (ext) => {
      if (ext === "docx") return ["pdf", "txt", "html"];
      if (ext === "pdf") return ["docx", "txt", "html", "jpg", "png"];
      if (ext === "html" || ext === "htm") return ["pdf", "docx", "txt"];
      if (ext === "txt" || ext === "md") return ["pdf", "docx", "html"];
      return ["pdf", "docx", "txt", "html"];
    },
  },
  data: {
    accept: ".json,.csv,.xml,application/json,text/csv,application/xml,text/xml",
    noun: "JSON, CSV or XML files",
    targets: (ext) => ["csv", "json", "xml", "tsv", "html", "sql"].filter((format) => format !== ext),
    paste: {
      label: "Or paste JSON, CSV or XML",
      placeholder: '[{"name": "Ada", "city": "London"}]',
      mono: true,
      action: "Use this data",
      toFile: (text) => new File([text], `${UNTITLED}.${pastedType(text)}`, { type: "text/plain" }),
    },
  },
};

/** Formats every added file can be turned into. */
function sharedTargets(studio: Studio, files: File[]): string[] {
  const lists = files.map((file) => studio.targets(extensionOf(file.name)));
  return (lists[0] ?? studio.targets("")).filter((format) => lists.every((list) => list.includes(format)));
}

const CAN_KEEP: Record<string, string> = { jpg: "jpg", jpeg: "jpg", png: "png", webp: "webp", bmp: "bmp", gif: "png", svg: "png" };

function StudioWorkspace({ id }: { id: StudioId }) {
  const studio = STUDIOS[id];
  const params = useSearchParams();
  const resize = id === "images" && params.get("mode") === "resize";
  const wanted = params.get("to")?.toLowerCase();
  const [picked, setPicked] = useState<string>();
  const [options, setOptions] = useState(DEFAULT_CONVERT_OPTIONS);

  const targetsFor = (files: File[]) => (resize ? ["same", "jpg", "png", "webp"] : sharedTargets(studio, files));
  const targetFor = (files: File[]) => {
    const targets = targetsFor(files);
    return [picked, wanted].find((format) => format && targets.includes(format)) ?? targets[0] ?? "txt";
  };

  return (
    <ToolWorkspace
      href={`${usePathname()}${params.size > 0 ? `?${params}` : ""}`}
      accept={studio.accept}
      noun={studio.noun}
      paste={studio.paste}
      mode="batch"
      actionLabel={resize ? "Resize" : "Convert"}
      busyLabel={resize ? "Resizing" : "Converting"}
      againLabel={resize ? "Resize another" : "Convert another"}
      options={(files) => (
        <ConvertFields
          files={files}
          targets={targetsFor(files)}
          target={targetFor(files)}
          onTarget={setPicked}
          options={options}
          onOptions={setOptions}
          detailed={studio.detailed}
          resize={resize}
        />
      )}
      run={(files, job) => {
        const target = targetFor(files);
        const format = target === "same" ? (CAN_KEEP[extensionOf(files[0].name)] ?? "jpg") : target;
        return convertFiles(files, format, resize ? options : { ...options, image: {} }, job);
      }}
    />
  );
}

const WorkspaceFallback = () => <div className="surface min-h-80" aria-hidden />;

export function StudioTool({ id }: { id: StudioId }) {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <StudioWorkspace key={id} id={id} />
    </Suspense>
  );
}

function HeadingFromAddress({ fallback }: { fallback: string }) {
  const params = useSearchParams();
  if (params.get("mode") === "resize") return "Resize images";
  const from = params.get("from");
  const to = params.get("to");
  const known = /^[a-z0-9]{2,5}$/i;
  return from && to && known.test(from) && known.test(to) ? `${formatLabel(from)} to ${formatLabel(to)}` : fallback;
}

/** "AVIF to WebP" when the visitor came from that link, otherwise the page's own name. */
export function StudioHeading({ fallback }: { fallback: string }) {
  return (
    <Suspense fallback={fallback}>
      <HeadingFromAddress fallback={fallback} />
    </Suspense>
  );
}

// ── Compress images ─────────────────────────────────────────────────────────

export function CompressTool() {
  const [quality, setQuality] = useState(75);
  return (
    <ToolWorkspace
      href="/compress"
      accept="image/jpeg,image/png,image/webp,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.bmp,.avif,.heic,.heif"
      noun="images"
      mode="batch"
      shrinks
      actionLabel="Compress"
      busyLabel="Making your images smaller"
      againLabel="Compress more"
      options={(files) => (
        <>
          <SliderField
            label="Quality"
            low="Smaller file"
            high="Clearer picture"
            min={30}
            max={95}
            value={quality}
            onChange={setQuality}
          />
          {files.some((file) => !/^(jpe?g|webp)$/.test(extensionOf(file.name))) && (
            <p className="text-sm text-muted-foreground">
              JPG and WebP files keep their format. Other images are saved as WebP, which is much smaller.
            </p>
          )}
        </>
      )}
      run={([file], job) => compressImage(file, quality / 100, job)}
    />
  );
}

// ── PDF tools: images to PDF, PDF to images ─────────────────────────────────

function ImagesToPdf() {
  const [sheet, setSheet] = useState<{ size: "original" | "a4"; orientation: "auto" | "portrait" | "landscape" }>({
    size: "a4",
    orientation: "auto",
  });
  return (
    <ToolWorkspace
      href="/pdf-tools?tab=images"
      accept={IMAGE_TYPES}
      noun="images"
      mode="combine"
      sortable
      actionLabel="Create PDF"
      busyLabel="Creating your PDF"
      againLabel="Create another"
      options={() => (
        <>
          <ChoiceField
            label="Page size"
            value={sheet.size}
            choices={[
              { value: "a4", label: "A4", hint: "Best for printing" },
              { value: "original", label: "Same as each image", hint: "No white borders" },
            ]}
            onChange={(size) => setSheet({ ...sheet, size })}
          />
          {sheet.size === "a4" && (
            <ChoiceField
              label="Direction"
              value={sheet.orientation}
              choices={[
                { value: "auto", label: "Fit each image" },
                { value: "portrait", label: "Upright" },
                { value: "landscape", label: "Sideways" },
              ]}
              onChange={(orientation) => setSheet({ ...sheet, orientation })}
            />
          )}
        </>
      )}
      run={(files, job) => convertFiles(files, "pdf", { ...DEFAULT_CONVERT_OPTIONS, sheet }, job)}
    />
  );
}

function PdfToImages() {
  const [target, setTarget] = useState("jpg");
  const [options, setOptions] = useState(DEFAULT_CONVERT_OPTIONS);
  return (
    <ToolWorkspace
      href="/pdf-tools?tab=pdfToImage"
      accept=".pdf,application/pdf"
      noun="PDF"
      mode="one"
      actionLabel="Create images"
      busyLabel="Drawing your pages"
      options={(files) => (
        <ConvertFields
          files={files}
          targets={["jpg", "png", "webp"]}
          target={target}
          onTarget={setTarget}
          options={options}
          onOptions={setOptions}
          detailed
        />
      )}
      run={(files, job) => convertFiles(files, target, options, job)}
    />
  );
}

function PdfTabs() {
  const params = useSearchParams();
  const toImages = /^pdf-?to-?image$/i.test(params.get("tab") ?? "");
  const tabs = [
    { label: "Images to PDF", href: "/pdf-tools?tab=images", active: !toImages },
    { label: "PDF to images", href: "/pdf-tools?tab=pdfToImage", active: toImages },
  ];
  return (
    <div className="space-y-3">
      <nav aria-label="PDF tool" className="grid grid-cols-2 gap-1 rounded-card border border-border bg-card p-1 sm:inline-grid">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            scroll={false}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center justify-center rounded-control px-5 text-sm font-medium transition-colors",
              tab.active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {toImages ? <PdfToImages /> : <ImagesToPdf />}
    </div>
  );
}

export function PdfTools() {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <PdfTabs />
    </Suspense>
  );
}

"use client";

import { useState, useRef, useMemo, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Upload,
  ShieldCheck,
  Cpu,
  WifiOff,
  Search,
  X,
  ArrowRight,
  Sparkles,
  Layers,
  Minimize2,
  Video,
  FileSpreadsheet,
  Archive,
  History,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatFileSize,
  getFileExtension,
  getFormatMetadata,
} from "@/lib/registry";
import {
  TOOLS_CATALOG,
  TOOL_CATEGORIES,
  type ToolCategoryId,
} from "@/lib/tools-catalog";
import { PSEO_PAIRS } from "@/lib/pseo-registry";
import { HomepageJsonLd } from "@/components/seo/json-ld";

/*
 * Palette for this page
 * text:    #181A20 primary · slate-600 secondary · slate-500 muted
 * surface: #EEF1F6 page · white raised · slate-50 inset
 * lines:   slate-200 hairline · slate-300 hover
 * accent:  #D63F33 fill (white text 4.5:1) · #C2372D ink · #EE5448 brand mark only
 */

const SUPPORTED_FORMAT_PILLS: Array<{ ext: string; href: string }> = [
  { ext: "PDF", href: "/pdf-tools" },
  { ext: "DOCX", href: "/convert/docx-to-pdf" },
  { ext: "PPTX", href: "/convert/pptx-to-pdf" },
  { ext: "PPT", href: "/convert/ppt-to-pdf" },
  { ext: "TXT", href: "/convert/text-to-pdf" },
  { ext: "HTML", href: "/convert/html-to-pdf" },
  { ext: "JPG", href: "/convert/jpg-to-pdf" },
  { ext: "PNG", href: "/convert/png-to-webp" },
  { ext: "WEBP", href: "/convert/webp-to-png" },
  { ext: "AVIF", href: "/convert/avif-to-png" },
  { ext: "HEIC", href: "/convert/heic-to-jpg" },
  { ext: "SVG", href: "/convert/svg-to-png" },
  { ext: "GIF", href: "/convert/gif-to-mp4" },
  { ext: "BMP", href: "/convert/bmp-to-png" },
  { ext: "MP4", href: "/convert/mp4-to-webm" },
  { ext: "WEBM", href: "/convert/webm-to-mp4" },
  { ext: "MOV", href: "/convert/mov-to-mp4" },
  { ext: "MKV", href: "/convert/mkv-to-mp4" },
  { ext: "AVI", href: "/convert/avi-to-mp4" },
  { ext: "MP3", href: "/convert/mp3-to-wav" },
  { ext: "WAV", href: "/convert/wav-to-mp3" },
  { ext: "FLAC", href: "/convert/flac-to-mp3" },
  { ext: "AAC", href: "/convert/aac-to-mp3" },
  { ext: "OGG", href: "/convert/ogg-to-mp3" },
  { ext: "M4A", href: "/convert/m4a-to-mp3" },
  { ext: "JSON", href: "/convert/json-to-csv" },
  { ext: "CSV", href: "/convert/csv-to-json" },
  { ext: "XML", href: "/convert/xml-to-json" },
  { ext: "ZIP", href: "/tools/archive" },
];

const HOME_FAQS = [
  {
    question: "Is Switchr completely free with no file limits or watermarks?",
    answer:
      "Yes. Every PDF, image, AI photo enhancer, video, audio, document, data, and ZIP archive tool on Switchr is 100% free forever with zero daily conversion limits, zero watermarks, and no mandatory sign-up.",
  },
  {
    question: "Are my confidential PDFs and personal photos uploaded to a cloud server?",
    answer:
      "Never. Switchr runs 100% client-side inside your browser using WebAssembly, WebGPU, and HTML5 Canvas. Zero bytes of your contracts, financial statements, medical records, or family photos ever leave your device.",
  },
  {
    question: "How do I convert iPhone HEIC photos to JPG, PNG, or PDF on Windows?",
    answer:
      "Open the HEIC to JPG, HEIC to PNG, or HEIC to PDF converter on Switchr and drop your .heic files in. Our embedded libheif WebAssembly decoder converts Apple iPhone photos directly in your browser without paid codecs.",
  },
  {
    question: "Can Switchr merge, split, compress, and password-protect PDF files offline?",
    answer:
      "Yes. Switchr installs as an offline-capable Progressive Web App (PWA). Once loaded, you can merge PDFs, split pages, shrink PDF size, apply AES-128 encryption, or unlock restricted PDFs even without an internet connection.",
  },
  {
    question: "How does the AI Photo Enhancer upscale blurry images up to 4K?",
    answer:
      "Switchr executes Real-ESRGAN neural super-resolution models locally via WebGPU and WebAssembly, upscaling low-resolution images by 2x or 4x while providing 14 tone sliders and a live RGB histogram.",
  },
  {
    question: "Which video, audio, document, and data formats does Switchr support?",
    answer:
      "Switchr supports 29+ core formats and 100+ tools across PDF, DOCX, PPTX, PPT, HTML, TXT, JPG, PNG, WebP, AVIF, HEIC, SVG, GIF, BMP, MP4, WebM, MOV, MKV, AVI, MP3, WAV, FLAC, AAC, OGG, M4A, JSON, CSV, XML, and ZIP.",
  },
];

function HomeSearchSync({ onQuery }: { onQuery: (q: string) => void }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const q = searchParams.get("q");
    if (q !== null) {
      onQuery(q);
    }
  }, [searchParams, onQuery]);
  return null;
}

const FLAGSHIP_STUDIOS = [
  {
    id: "studio-ai-enhancer",
    kind: "image" as FileKind,
    meta: "Real-ESRGAN · WebGPU",
    title: "Photo enhancer and 4K upscaler",
    desc: "Upscale photos 2x or 4x with Real-ESRGAN, then adjust them with 14 tone and color sliders, a live RGB histogram and a before and after split view.",
    chips: ["2x and 4x upscale", "14 tone sliders", "Live histogram", "HEIC input"],
    icon: Sparkles,
    primaryHref: "/tools/enhance",
    primaryLabel: "Open enhancer",
  },
  {
    id: "studio-pdf-suite",
    kind: "pdf" as FileKind,
    meta: "5 tools",
    title: "PDF suite",
    desc: "Combine images and HEIC scans into A4 PDFs, export pages as 300 DPI images in one ZIP, add or remove AES-128 passwords, and turn text into PDF.",
    chips: ["Merge and split", "300 DPI export", "AES-128 lock", "Unlock"],
    icon: Layers,
    primaryHref: "/pdf-tools",
    primaryLabel: "Open PDF suite",
  },
  {
    id: "studio-compressor",
    kind: "pdf" as FileKind,
    meta: "PDF · JPG · PNG · WebP",
    title: "File compressor",
    desc: "Shrink PDFs and photos to fit upload portals and email attachment limits, with a quality slider and the exact bytes saved.",
    chips: ["PDF compaction", "Photo quantization", "Quality slider", "Bytes saved"],
    icon: Minimize2,
    primaryHref: "/compress",
    primaryLabel: "Open compressor",
  },
  {
    id: "studio-media-ffmpeg",
    kind: "video" as FileKind,
    meta: "FFmpeg · WebAssembly",
    title: "Video, GIF and audio converter",
    desc: "Convert MP4, WebM, MOV, MKV and AVI clips, make looping GIFs with an adaptive palette, or convert MP3, WAV, FLAC, AAC, OGG and M4A up to 320 kbps.",
    chips: ["MP4 · WebM · MOV", "Video to GIF", "320 kbps audio", "Extract MP3"],
    icon: Video,
    primaryHref: "/convert/video",
    primaryLabel: "Open video",
    secondaryHref: "/convert/audio",
    secondaryLabel: "Audio",
  },
  {
    id: "studio-data",
    kind: "data" as FileKind,
    meta: "RFC 4180 CSV",
    title: "JSON, CSV and XML converter",
    desc: "Convert nested JSON, spreadsheet CSV and XML side by side, with header detection and a live table preview.",
    chips: ["JSON ↔ CSV", "JSON ↔ XML", "Table preview", "Header detection"],
    icon: FileSpreadsheet,
    primaryHref: "/convert/data",
    primaryLabel: "Open data converter",
  },
  {
    id: "studio-archive-workspace",
    kind: "archive" as FileKind,
    meta: "Works offline",
    title: "ZIP archives and history",
    desc: "Create ZIP files or open and unpack them without extra software, download recent conversions again, and keep working offline.",
    chips: ["Create and extract", "Local history", "Offline app", "No tracking"],
    icon: Archive,
    primaryHref: "/tools/archive",
    primaryLabel: "Open ZIP tools",
    secondaryHref: "/history",
    secondaryLabel: "History",
  },
];

const COMPARISON_ROWS = [
  { label: "Where files go", local: "Stay on your device", cloud: "Uploaded to a server" },
  { label: "Waiting", local: "Starts right away", cloud: "Upload, queue, then download" },
  { label: "Daily limits", local: "None", cloud: "Varies by service" },
  { label: "Offline", local: "Works offline as an app", cloud: "Needs a connection" },
  { label: "4K upscaling", local: "Built in, Real-ESRGAN", cloud: "Varies by service" },
];

function getDefaultStudioHref(ext: string, category?: string): string {
  switch (category) {
    case "image":
      return "/convert/images";
    case "document":
      return ext === "pdf" ? "/pdf-tools" : "/convert/documents";
    case "audio":
      return "/convert/audio";
    case "video":
      return "/convert/video";
    case "data":
      return "/convert/data";
    case "archive":
      return "/tools/archive";
    default:
      if (ext === "pdf") return "/pdf-tools";
      if (ext === "zip") return "/tools/archive?tab=extract";
      return "/convert";
  }
}

function getSmartActionHref(ext: string, actionId: string, toFormat: string): string {
  if (actionId === "protect-pdf") return "/pdf-tools?tab=protect";
  if (actionId === "unlock-pdf") return "/pdf-tools?tab=unlock";
  if (actionId === "extract-zip") return "/tools/archive?tab=extract";
  if (actionId === "create-zip") return "/tools/archive?tab=create";
  if (actionId === "compress") return ext === "pdf" ? "/compress?tab=pdf" : "/compress?tab=image";
  if (ext === "pdf" && (toFormat === "png" || toFormat === "jpg" || toFormat === "webp")) {
    return "/pdf-tools?tab=pdfToImage";
  }
  const directPairSlug = `${ext.toLowerCase()}-to-${toFormat.toLowerCase()}`;
  if (PSEO_PAIRS.some((p) => p.slug === directPairSlug)) {
    return `/convert/${directPairSlug}`;
  }
  const meta = getFormatMetadata(ext);
  switch (meta?.category) {
    case "image":
      return `/convert/images?from=${ext}&to=${toFormat}`;
    case "document":
      return `/convert/documents?from=${ext}&to=${toFormat}`;
    case "audio":
      return `/convert/audio?from=${ext}&to=${toFormat}`;
    case "video":
      return `/convert/video?from=${ext}&to=${toFormat}`;
    case "data":
      return `/convert/data?from=${ext}&to=${toFormat}`;
    case "archive":
      return "/tools/archive?tab=extract";
    default:
      return "/convert";
  }
}

/*
 * File kinds: each tool reads as a sheet from the file drawer. The folded
 * corner carries one toned-down color per kind, so color means file type.
 */
type FileKind = "pdf" | "image" | "document" | "video" | "audio" | "data" | "archive";

const KIND_TONE: Record<FileKind, string> = {
  pdf: "#D63F33",
  image: "#2F8A7A",
  document: "#3B68B0",
  video: "#7057B8",
  audio: "#B7791F",
  data: "#4A7A36",
  archive: "#64748B",
};

function kindOf(categories: readonly string[]): FileKind {
  for (const k of ["video", "audio", "data", "archive", "image", "document"] as const) {
    if (categories.includes(k)) return k;
  }
  return "pdf";
}

function FileIcon({
  icon: Icon,
  kind,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  kind: FileKind;
}) {
  const tone = KIND_TONE[kind];
  return (
    <span
      className="relative inline-flex h-12 w-10 shrink-0 items-center justify-center transition-transform duration-150 group-hover:-rotate-3"
      style={{ color: tone }}
      aria-hidden
    >
      <svg viewBox="0 0 40 48" className="absolute inset-0 h-full w-full" fill="none">
        {/* sheet tucked behind, like the next file in the drawer */}
        <path
          d="M8 4.5h20L36.5 13v29a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"
          fill="currentColor"
          fillOpacity={0.08}
          transform="translate(2.5 2.5)"
        />
        {/* sheet */}
        <path
          d="M5 1.5h20L34.5 11v31a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 42V4A2.5 2.5 0 0 1 5 1.5Z"
          fill="#FFFFFF"
          stroke="currentColor"
          strokeOpacity={0.28}
        />
        <path
          d="M5 1.5h20L34.5 11v31a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 42V4A2.5 2.5 0 0 1 5 1.5Z"
          fill="currentColor"
          fillOpacity={0.05}
        />
        {/* folded corner */}
        <path
          d="M25 1.5V8.5a2.5 2.5 0 0 0 2.5 2.5h7Z"
          fill="currentColor"
          fillOpacity={0.22}
          stroke="currentColor"
          strokeOpacity={0.5}
          strokeLinejoin="round"
        />
        {/* text lines at the foot of the sheet */}
        <rect x="8" y="34" width="14" height="2" rx="1" fill="currentColor" fillOpacity={0.75} />
        <rect x="8" y="38.5" width="9" height="2" rx="1" fill="currentColor" fillOpacity={0.3} />
      </svg>
      <Icon className="relative -mt-2 h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}

/* Signature detail: a file extension set as a small mono file tab */
function ExtTab({ ext, tone = "neutral" }: { ext: string; tone?: "neutral" | "accent" }) {
  return (
    <span
      className={
        tone === "accent"
          ? "inline-flex h-6 items-center rounded-md border border-[#D63F33]/25 bg-[#D63F33]/[0.06] px-2 font-mono text-xs text-[#C2372D]"
          : "inline-flex h-6 items-center rounded-md border border-slate-200 bg-slate-50 px-2 font-mono text-xs text-slate-600"
      }
    >
      .{ext.toLowerCase()}
    </span>
  );
}

function SectionHeader({
  title,
  desc,
  href,
  linkLabel,
}: {
  title: string;
  desc: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-xl font-medium tracking-tight text-[#181A20] sm:text-2xl">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{desc}</p>
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-slate-600 hover:text-[#181A20] transition-colors"
        >
          <span>{linkLabel}</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </Link>
      )}
    </div>
  );
}

const cardBase = "rounded-xl border border-slate-200 bg-white";

export default function HomePage() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<ToolCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [detectedFile, setDetectedFile] = useState<{
    name: string;
    size: number;
    ext: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<ToolCategoryId, number> = {
      all: TOOLS_CATALOG.length,
      organize: 0,
      optimize: 0,
      convert: 0,
      security: 0,
      image: 0,
      document: 0,
      video: 0,
      audio: 0,
      data: 0,
      archive: 0,
    };
    for (const tool of TOOLS_CATALOG) {
      for (const cat of tool.categories) {
        counts[cat] += 1;
      }
    }
    return counts;
  }, []);

  const visibleTools = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return TOOLS_CATALOG.filter((tool) => {
      const matchesCat =
        activeCategory === "all" || tool.categories.includes(activeCategory);
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.desc.toLowerCase().includes(q) ||
        tool.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const handleFile = (file: File) => {
    const ext = getFileExtension(file.name);
    const meta = getFormatMetadata(ext);

    setDetectedFile({ name: file.name, size: file.size, ext });
    toast.success(`Detected ${meta?.name || (ext ? ext.toUpperCase() : "file")} (${formatFileSize(file.size)})`);

    if (!meta?.smartActions || meta.smartActions.length === 0) {
      router.push(getDefaultStudioHref(ext, meta?.category));
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const detectedMeta = detectedFile ? getFormatMetadata(detectedFile.ext) : undefined;

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 pt-12 pb-20 sm:px-6 lg:px-8">
      <Suspense fallback={null}>
        <HomeSearchSync onQuery={setSearchQuery} />
      </Suspense>
      <HomepageJsonLd
        tools={TOOLS_CATALOG.map((t) => ({
          name: t.title,
          url: t.href,
          description: t.desc,
        }))}
        faqs={HOME_FAQS}
      />

      {/* ── 1. Hero, search and category filter ── */}
      <div>
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-[#181A20] sm:text-4xl lg:text-5xl lg:leading-[1.1]">
            Convert, compress and protect files without uploading them
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            {TOOLS_CATALOG.length} free tools for PDFs, images, video, audio, documents, data and ZIP archives. Every file is processed in your browser and stays on your device.
          </p>

          <div className="relative mx-auto mt-8 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tools and formats"
              aria-label="Search tools on homepage"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-10 text-sm text-[#181A20] placeholder:text-slate-500 focus:border-[#D63F33] focus:outline-none focus:ring-2 focus:ring-[#D63F33]/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#181A20] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div
            id="filterBar"
            role="tablist"
            aria-label="Filter tools by category"
            className="mt-6 flex flex-wrap items-center justify-center gap-2"
          >
            {TOOL_CATEGORIES.map((category) => {
              const isSelected = activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(category.id)}
                  data-cat={category.id}
                  className={`filter-pill inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D63F33]/30 ${
                    isSelected
                      ? "border-[#181A20] bg-[#181A20] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-[#181A20]"
                  }`}
                >
                  {category.label}
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isSelected ? "text-white/60" : "text-slate-500"
                    }`}
                  >
                    {categoryCounts[category.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── 2. Tool directory ── */}
        {visibleTools.length > 0 ? (
          <section
            id="tools"
            aria-label="Available file conversion and editing tools"
            className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
          >
            {visibleTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className={`${cardBase} group flex flex-col p-4 hover:border-slate-300 hover:bg-slate-50/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D63F33]/30`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <FileIcon icon={Icon} kind={kindOf(tool.categories)} />
                    {tool.badge && (
                      <span className="text-xs text-slate-500">
                        {tool.badge.charAt(0).toUpperCase() + tool.badge.slice(1).toLowerCase()}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 text-sm font-medium text-[#181A20]">
                    {tool.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-slate-600">
                    {tool.desc}
                  </p>
                </Link>
              );
            })}
          </section>
        ) : (
          <div className={`${cardBase} mt-12 p-12 text-center`}>
            <p className="text-base font-medium text-[#181A20]">
              No tools match &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Try a format like PDF, HEIC, WebP, MP4, MP3, DOCX or JSON
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("all");
              }}
              className="mt-4 inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-[#181A20] hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Show all {TOOLS_CATALOG.length} tools
            </button>
          </div>
        )}
      </div>

      {/* ── 3. Drop a file: the conversion slip ── */}
      <section
        aria-label="Smart file detector dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border bg-white p-6 transition-colors sm:p-8 ${
          isDragging ? "border-[#D63F33] bg-[#D63F33]/[0.03]" : "border-slate-200"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFile(e.target.files[0]);
            }
          }}
          className="hidden"
        />

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_420px]">
          <div>
            <h2 className="text-xl font-medium tracking-tight text-[#181A20] sm:text-2xl">
              Not sure which tool? Drop the file here
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600">
              The file type is read on your device, and you get the conversions, compression and protection that fit it. Nothing is uploaded.
            </p>
            <ul className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
              <li className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-slate-500" strokeWidth={1.5} />
                Nothing uploaded
              </li>
              <li className="inline-flex items-center gap-2">
                <Cpu className="h-4 w-4 text-slate-500" strokeWidth={1.5} />
                WebAssembly and WebGPU
              </li>
              <li className="inline-flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-slate-500" strokeWidth={1.5} />
                Works offline
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#D63F33] px-4 text-sm font-medium text-white hover:bg-[#C2372D] active:scale-[0.98] transition-[background-color,transform] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D63F33]/40 focus-visible:ring-offset-2"
              >
                <Upload className="h-4 w-4" strokeWidth={1.5} />
                <span>Choose a file</span>
              </button>
              <Link
                href="/history"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-[#181A20] hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                <History className="h-4 w-4 text-slate-500" strokeWidth={1.5} />
                <span>History</span>
              </Link>
            </div>
          </div>

          {/* The slip: an example until a file is dropped, then the real file */}
          <div
            className="rounded-xl border border-slate-200 bg-slate-50 p-2"
            aria-live="polite"
          >
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{detectedFile ? "Your file" : "Example"}</span>
                {detectedFile && (
                  <button
                    type="button"
                    onClick={() => setDetectedFile(null)}
                    className="inline-flex h-6 items-center rounded-md px-2 text-xs text-slate-500 hover:bg-slate-100 hover:text-[#181A20] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {detectedFile ? (
                <>
                  <div className="mt-3 flex items-center gap-3">
                    <ExtTab ext={detectedFile.ext || "file"} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#181A20]">
                      {detectedFile.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500">
                      {formatFileSize(detectedFile.size)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {detectedMeta?.name || detectedFile.ext.toUpperCase()}
                  </p>

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <p className="text-xs text-slate-500">Suggested</p>
                    <div className="mt-2 flex flex-col gap-1">
                      {detectedMeta?.smartActions?.map((act) => (
                        <Link
                          key={act.id}
                          href={getSmartActionHref(detectedFile.ext, act.id, act.toFormat)}
                          className="group flex h-9 items-center justify-between gap-3 rounded-md px-2 text-sm text-[#181A20] hover:bg-slate-50 transition-colors"
                        >
                          <span className="truncate">{act.label}</span>
                          <span className="flex shrink-0 items-center gap-2">
                            {act.badge && (
                              <span className="text-xs text-slate-500">{act.badge}</span>
                            )}
                            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#181A20] transition-colors" strokeWidth={1.5} />
                          </span>
                        </Link>
                      ))}
                      {detectedMeta?.category === "image" && (
                        <Link
                          href="/tools/enhance"
                          className="group flex h-9 items-center justify-between gap-3 rounded-md px-2 text-sm text-[#181A20] hover:bg-slate-50 transition-colors"
                        >
                          <span>Enhance or upscale to 4K</span>
                          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#181A20] transition-colors" strokeWidth={1.5} />
                        </Link>
                      )}
                    </div>
                    <Link
                      href={getDefaultStudioHref(detectedFile.ext, detectedMeta?.category)}
                      className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#181A20] px-4 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
                    >
                      <span>Open the full converter</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-3 flex items-center gap-3">
                    <ExtTab ext="png" />
                    <span className="min-w-0 flex-1 truncate text-sm text-[#181A20]">
                      product-shot-final.png
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-500">4.2 MB</span>
                  </div>
                  <div className="my-3 ml-4 h-4 border-l border-dashed border-slate-300" aria-hidden />
                  <div className="flex items-center gap-3">
                    <ExtTab ext="webp" tone="accent" />
                    <span className="min-w-0 flex-1 truncate text-sm text-[#181A20]">
                      product-shot-final.webp
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#181A20]">1.3 MB</span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 font-mono text-xs tabular-nums text-slate-500">
                    <span>Uploaded</span>
                    <span className="text-[#181A20]">0 bytes</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. Formats ── */}
      <section aria-label="Supported file formats" className="space-y-6">
        <SectionHeader
          title="Browse by format"
          desc="Each format opens its converter"
          href="/convert"
          linkLabel="All format pairs"
        />
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_FORMAT_PILLS.map((fmt) => (
            <Link
              key={fmt.ext}
              href={fmt.href}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 font-mono text-[13px] text-slate-700 hover:border-slate-300 hover:text-[#181A20] transition-colors"
            >
              .{fmt.ext.toLowerCase()}
            </Link>
          ))}
        </div>
      </section>

      {/* ── 5. Studios ── */}
      <section aria-label="Flagship multi-tool workspaces" className="space-y-6">
        <SectionHeader
          title="Studios for detailed work"
          desc="Sliders, live histograms, DPI settings and table previews, each in its own workspace"
          href="/tools"
          linkLabel="All tools"
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FLAGSHIP_STUDIOS.map((studio) => {
            const Icon = studio.icon;
            return (
              <div
                key={studio.id}
                className={`${cardBase} group flex flex-col justify-between p-6`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <FileIcon icon={Icon} kind={studio.kind} />
                    <span className="font-mono text-xs text-slate-500">{studio.meta}</span>
                  </div>
                  <h3 className="mt-4 text-base font-medium text-[#181A20]">
                    {studio.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {studio.desc}
                  </p>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {studio.chips.map((chip) => (
                      <li
                        key={chip}
                        className="inline-flex h-6 items-center rounded-md bg-slate-100 px-2 text-xs text-slate-600"
                      >
                        {chip}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Link
                    href={studio.primaryHref}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-[#181A20] hover:border-slate-300 hover:bg-slate-50 transition-colors"
                  >
                    <span>{studio.primaryLabel}</span>
                    <ArrowRight className="h-4 w-4 text-slate-500" strokeWidth={1.5} />
                  </Link>
                  {studio.secondaryHref && studio.secondaryLabel && (
                    <Link
                      href={studio.secondaryHref}
                      className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-[#181A20] transition-colors"
                    >
                      {studio.secondaryLabel}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 6. Figures and how it works ── */}
      <section aria-label="How SwitchRX works and privacy guarantees" className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { value: String(TOOLS_CATALOG.length), label: "Tools", desc: "PDF, image, video, audio, data and ZIP", href: "/tools" },
            { value: String(SUPPORTED_FORMAT_PILLS.length), label: "Formats", desc: "Office, HEIC, audio, video and data", href: "/convert" },
            { value: "$0", label: "Price", desc: "No daily limits, watermarks or sign-up", href: "/about" },
            { value: "0 bytes", label: "Uploaded", desc: "Files are processed in your browser", href: "/privacy" },
          ].map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className={`${cardBase} flex flex-col p-5 hover:border-slate-300 transition-colors`}
            >
              <span className="text-sm text-slate-600">{stat.label}</span>
              <span className="mt-2 text-3xl font-medium tracking-tight tabular-nums text-[#181A20]">
                {stat.value}
              </span>
              <span className="mt-1 text-xs text-slate-500">{stat.desc}</span>
            </Link>
          ))}
        </div>

        <ol className={`${cardBase} grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-3 md:divide-x md:divide-y-0`}>
          {[
            {
              title: "Pick a tool or drop a file",
              desc: "Choose from the tools above or drop a file on the detector. Its format and size are read on your device.",
            },
            {
              title: "Adjust the settings",
              desc: "Set compression, page order, passwords, upscaling, audio bitrate or the CSV and JSON preview, right in the tab.",
            },
            {
              title: "Download the result",
              desc: "WebAssembly and WebGPU process the file on your device. Share it with a QR code, or keep working offline.",
            },
          ].map((item, i) => (
            <li key={item.title} className="p-6">
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2 text-base font-medium text-[#181A20]">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── 7. Why local, and the comparison ── */}
      <section
        aria-label="Why choose Switchr local WebAssembly file converter"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        <article className={`${cardBase} space-y-4 p-6 sm:p-8 lg:col-span-6`}>
          <h2 className="text-xl font-medium tracking-tight text-[#181A20] sm:text-2xl">
            A free file converter and PDF suite that never uploads your files
          </h2>
          <p className="text-sm leading-6 text-slate-600">
            Most online converters upload your legal PDFs, tax statements, iPhone HEIC photos and spreadsheets to remote servers, where they wait in queues and storage buckets. <strong className="font-medium text-[#181A20]">Switchr (SwitchRX)</strong> runs the same kinds of codecs, including <strong className="font-medium text-[#181A20]">FFmpeg WebAssembly</strong>, <strong className="font-medium text-[#181A20]">libheif</strong>, <strong className="font-medium text-[#181A20]">PDF-lib</strong> and <strong className="font-medium text-[#181A20]">Real-ESRGAN on WebGPU</strong>, inside your browser&apos;s own memory.
          </p>
          <p className="text-sm leading-6 text-slate-600">
            You can <Link href="/convert/merge-pdf" className="text-[#C2372D] underline decoration-[#C2372D]/30 underline-offset-2 hover:decoration-[#C2372D]">merge and split PDF documents</Link>, <Link href="/compress" className="text-[#C2372D] underline decoration-[#C2372D]/30 underline-offset-2 hover:decoration-[#C2372D]">compress PDFs and images</Link>, <Link href="/convert/heic-to-jpg" className="text-[#C2372D] underline decoration-[#C2372D]/30 underline-offset-2 hover:decoration-[#C2372D]">convert iPhone HEIC photos to JPG or PDF</Link>, <Link href="/tools/enhance" className="text-[#C2372D] underline decoration-[#C2372D]/30 underline-offset-2 hover:decoration-[#C2372D]">upscale blurry images to 4K</Link> or <Link href="/convert/mp4-to-mp3" className="text-[#C2372D] underline decoration-[#C2372D]/30 underline-offset-2 hover:decoration-[#C2372D]">extract 320 kbps MP3 audio from video</Link>, and the work starts right away, with no upload or download wait.
          </p>
        </article>

        <div className={`${cardBase} overflow-x-auto p-6 sm:p-8 lg:col-span-6`}>
          <h3 className="mb-4 text-base font-medium text-[#181A20]">
            In your browser vs cloud converters
          </h3>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th scope="col" className="py-2 pr-4 font-normal"><span className="sr-only">Capability</span></th>
                <th scope="col" className="px-4 py-2 font-medium text-[#181A20]">Switchr</th>
                <th scope="col" className="py-2 pl-4 font-normal">Cloud converters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="py-3 pr-4 font-normal text-slate-600">{row.label}</th>
                  <td className="px-4 py-3 text-[#181A20]">{row.local}</td>
                  <td className="py-3 pl-4 text-slate-500">{row.cloud}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── 8. Popular converters ── */}
      <section aria-label="Popular direct file format converters" className="space-y-6">
        <SectionHeader
          title="Popular converters"
          desc={`${PSEO_PAIRS.length} dedicated format pairs, each on its own page`}
          href="/tools"
          linkLabel="Full directory"
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {PSEO_PAIRS.map((pair) => (
            <Link
              key={pair.slug}
              href={`/convert/${pair.slug}`}
              className="group flex h-10 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#181A20] hover:border-slate-300 hover:bg-slate-50 transition-colors"
            >
              <span className="truncate">
                {pair.fromFormat} to {pair.toFormat}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#181A20] transition-colors" strokeWidth={1.5} />
            </Link>
          ))}
        </div>
      </section>

      {/* ── 9. FAQ (matches FAQPage schema) ── */}
      <section aria-label="Frequently asked questions" className="space-y-6">
        <SectionHeader
          title="Questions"
          desc="Privacy, PDF security and using Switchr offline"
          href="/faq"
          linkLabel="All questions"
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {HOME_FAQS.map((item) => (
            <details
              key={item.question}
              className={`${cardBase} group p-5 open:border-slate-300`}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-[#181A20]">
                <span>{item.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 group-open:rotate-180" strokeWidth={1.5} />
              </summary>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

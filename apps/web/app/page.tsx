"use client";

import { useState, useRef, useMemo, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Upload,
  ShieldCheck,
  Zap,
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
  CheckCircle2,
  FileCode,
  Settings2,
  Download,
  History,
  Lock,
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
    badge: "AI Neural Engine",
    title: "AI Photo Enhancer & 4K Upscaler",
    desc: "Restore clarity with in-browser Real-ESRGAN 2x/4x super-resolution, AI Auto-Calibrate, 14 precision tone/color sliders, live RGB histogram, and interactive split comparison.",
    chips: ["Real-ESRGAN 4K", "14 Tone Sliders", "Live Histogram", "HEIC Ready"],
    color: "#8B3DB8",
    icon: Sparkles,
    primaryHref: "/tools/enhance",
    primaryLabel: "Launch AI Enhancer",
  },
  {
    id: "studio-pdf-suite",
    badge: "5-in-1 PDF Workspace",
    title: "Complete PDF Management & Security Suite",
    desc: "Compile multi-image and iPhone HEIC scans into A4 PDFs, extract 300 DPI PNG/JPG/WebP pages as a batch ZIP, encrypt with AES-128 passwords, unlock restricted PDFs, and format text to PDF.",
    chips: ["Merge & Split", "300 DPI Extract", "AES-128 Lock", "Unlock PDF"],
    color: "#EE5D4E",
    icon: Layers,
    primaryHref: "/pdf-tools",
    primaryLabel: "Open PDF Suite",
  },
  {
    id: "studio-compressor",
    badge: "Up to 80% Smaller",
    title: "Smart Adaptive File Compressor",
    desc: "Shrink heavy PDFs and high-resolution JPG, PNG, and WebP photos to meet strict portal or email attachment limits with calibrated quality sliders and exact byte-savings metrics.",
    chips: ["PDF Compaction", "Photo Quantization", "Quality Slider", "Live Metrics"],
    color: "#189B6E",
    icon: Minimize2,
    primaryHref: "/compress",
    primaryLabel: "Open Compressor",
  },
  {
    id: "studio-media-ffmpeg",
    badge: "FFmpeg WebAssembly",
    title: "Video, GIF & Studio Audio Transcoder",
    desc: "Transcode MP4, WebM, QuickTime MOV, MKV, and AVI clips, create adaptive-palette looping GIFs, or convert MP3, WAV, FLAC, AAC, OGG, and M4A tracks up to 320 kbps.",
    chips: ["MP4 / WebM / MOV", "Video to GIF", "320 kbps Audio", "Extract MP3"],
    color: "#E11D48",
    icon: Video,
    primaryHref: "/convert/video",
    primaryLabel: "Open Media Studio",
    secondaryHref: "/convert/audio",
    secondaryLabel: "Audio Studio",
  },
  {
    id: "studio-data",
    badge: "RFC-4180 & Live Preview",
    title: "JSON, CSV & XML Data Studio",
    desc: "Transform nested JSON arrays, Excel CSV spreadsheets, and XML hierarchies side-by-side with automatic header detection and an interactive live table preview.",
    chips: ["JSON ↔ CSV", "JSON ↔ XML", "Live Table", "Zero Data Leaks"],
    color: "#1D7D44",
    icon: FileSpreadsheet,
    primaryHref: "/convert/data",
    primaryLabel: "Open Data Studio",
  },
  {
    id: "studio-archive-workspace",
    badge: "ZIP + Local History + PWA",
    title: "ZIP Archive Studio & Offline Workspace",
    desc: "Create standard Deflate ZIP bundles or inspect and unpack .zip contents without WinRAR, re-download recent local conversions, and work completely offline via PWA caching.",
    chips: ["Create & Extract ZIP", "Local History", "Offline PWA", "Zero Tracking"],
    color: "#4B53B8",
    icon: Archive,
    primaryHref: "/tools/archive",
    primaryLabel: "Open ZIP Studio",
    secondaryHref: "/history",
    secondaryLabel: "View History",
  },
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
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 lg:px-8 space-y-16">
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
      {/* ── 1. Hero Section + Instant Search + Category Filter Pills ── */}
      <div>
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#181A20] sm:text-4xl lg:text-[42px] lg:leading-tight">
            Every tool you need to convert and edit files
          </h1>
          <p className="mt-3.5 text-base text-slate-600 sm:text-lg max-w-2xl mx-auto">
            Merge, split, compress, enhance, and convert PDFs, images, video, audio, documents, data, and ZIP archives—100% free and private in your browser.
          </p>

          {/* Instant Tool Search Bar */}
          <div className="mt-6 mx-auto max-w-md relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search all ${TOOLS_CATALOG.length} tools & formats (e.g. HEIC, Merge PDF, MP3, JSON)...`}
              aria-label="Search tools on homepage"
              className="w-full rounded-full border border-slate-300/90 bg-white py-2.5 pl-10 pr-9 text-sm text-[#181A20] placeholder:text-slate-400 shadow-xs focus:border-[#EE5448] focus:outline-none focus:ring-2 focus:ring-[#EE5448]/15 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#181A20] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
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
                  className={
                    isSelected
                      ? "filter-pill rounded-full bg-[#181A20] px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-xs transition cursor-pointer"
                      : "filter-pill rounded-full border border-slate-300/80 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:border-slate-400 transition cursor-pointer"
                  }
                >
                  {category.label}{" "}
                  <span
                    className={
                      isSelected
                        ? "ml-1 text-[11px] text-white/75"
                        : "ml-1 text-[11px] text-slate-400"
                    }
                  >
                    ({categoryCounts[category.id]})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── 2. Complete 5-Column Tool Cards Grid (All 104 Site Features) ── */}
        {visibleTools.length > 0 ? (
          <section
            id="tools"
            aria-label="Available file conversion and editing tools"
            className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
          >
            {visibleTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className="group flex flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-white shrink-0"
                      style={{ backgroundColor: tool.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    {tool.badge && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 text-[15px] font-bold text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                    {tool.title}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 line-clamp-2">
                    {tool.desc}
                  </p>
                </Link>
              );
            })}
          </section>
        ) : (
          <div className="mt-9 rounded-xl border border-slate-200/90 bg-white p-10 text-center shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <p className="text-base font-bold text-[#181A20]">
              No tools matched &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Try searching for PDF, HEIC, WebP, MP4, MP3, DOCX, PPTX, JSON, CSV, or ZIP.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("all");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#EE5448] px-4 py-2 text-xs font-semibold text-white hover:bg-[#dc4438] transition cursor-pointer"
            >
              Reset Filter &amp; Show All {TOOLS_CATALOG.length} Tools
            </button>
          </div>
        )}
      </div>

      {/* ── 3. Smart File Auto-Detector & Instant Action Bar ── */}
      <section
        aria-label="Smart file detector dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all ${
          isDragging
            ? "border-[#EE5448] ring-4 ring-[#EE5448]/10"
            : "border-slate-200/90"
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

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EE5448]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#EE5448] mb-2">
              <Zap className="h-3 w-3" />
              Smart Format Auto-Detection
            </div>
            <h2 className="text-lg font-bold text-[#181A20]">
              Not sure which tool to pick? Drop any file here
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-2xl">
              SwitchRX inspects your file extension locally and recommends the fastest conversion, compression, or security actions—with zero server uploads.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#189B6E]" />
                Zero Server Uploads
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-[#E6A825]" />
                WebAssembly &amp; WebGPU Accelerated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-4 w-4 text-[#2E67C8]" />
                Offline PWA Ready
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#EE5448] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#dc4438] transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Select Any File</span>
            </button>
            <Link
              href="/history"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-[#181A20] hover:bg-slate-100 transition-colors"
            >
              <History className="h-4 w-4 text-slate-600" />
              <span>History</span>
            </Link>
          </div>
        </div>

        {/* Instant Recommended Actions when a file is dropped */}
        {detectedFile && (
          <div className="mt-5 pt-5 border-t border-slate-200/90 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-semibold text-[#181A20]">
                Detected:{" "}
                <span className="font-bold text-[#EE5448]">{detectedFile.name}</span>{" "}
                <span className="text-slate-500 font-mono text-xs">
                  ({detectedMeta?.name || detectedFile.ext.toUpperCase()} •{" "}
                  {formatFileSize(detectedFile.size)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDetectedFile(null)}
                className="text-xs font-medium text-slate-500 hover:text-[#181A20] cursor-pointer"
              >
                Dismiss
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {detectedMeta?.smartActions?.map((act) => (
                <Link
                  key={act.id}
                  href={getSmartActionHref(detectedFile.ext, act.id, act.toFormat)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#181A20] hover:border-[#EE5448] hover:bg-white hover:text-[#EE5448] transition-all"
                >
                  <span>{act.label}</span>
                  {act.badge && (
                    <span className="rounded bg-[#EE5448]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#EE5448]">
                      {act.badge}
                    </span>
                  )}
                  <ArrowRight className="h-3 w-3" />
                </Link>
              ))}

              {detectedMeta?.category === "image" && (
                <Link
                  href="/tools/enhance"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B3DB8] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 transition"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Enhance &amp; 4K Upscale</span>
                </Link>
              )}

              <Link
                href={getDefaultStudioHref(detectedFile.ext, detectedMeta?.category)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#181A20] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                <span>Open Full Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* ── 4. Supported Formats Quick-Jump Bar (29 Formats) ── */}
      <section aria-label="Supported file formats" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#181A20]">
              Browse by File Extension
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Click any format below to jump directly into its client-side converter.
            </p>
          </div>
          <Link
            href="/convert"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#EE5448] hover:underline"
          >
            <span>Explore all format pairs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUPPORTED_FORMAT_PILLS.map((fmt) => (
            <Link
              key={fmt.ext}
              href={fmt.href}
              className="rounded-lg border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-bold text-[#181A20] shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-[#EE5448] hover:text-[#EE5448] transition-colors"
            >
              .{fmt.ext}
            </Link>
          ))}
        </div>
      </section>

      {/* ── 5. Flagship Multi-Tool Studios Showcase ── */}
      <section aria-label="Flagship multi-tool workspaces" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
              Full-Featured Interactive Studios
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Need granular sliders, live histograms, DPI settings, or live table previews? Open any dedicated workspace below.
            </p>
          </div>
          <Link
            href="/tools"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#EE5448] hover:underline"
          >
            <span>View complete directory</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FLAGSHIP_STUDIOS.map((studio) => {
            const Icon = studio.icon;
            return (
              <div
                key={studio.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-slate-300 hover:shadow-md transition-all"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-white shrink-0"
                      style={{ backgroundColor: studio.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {studio.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#181A20]">
                      {studio.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                      {studio.desc}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {studio.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <Link
                    href={studio.primaryHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#EE5448] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#dc4438] transition-colors"
                  >
                    <span>{studio.primaryLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {studio.secondaryHref && studio.secondaryLabel && (
                    <Link
                      href={studio.secondaryHref}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#181A20] hover:bg-slate-50 transition-colors"
                    >
                      <span>{studio.secondaryLabel}</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 6. How SwitchRX Works & Local-First Privacy Architecture ── */}
      <section aria-label="How SwitchRX works and privacy guarantees" className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              value: `${TOOLS_CATALOG.length}+`,
              label: "Built-In Tools",
              desc: "PDF, AI, image, media, data & ZIP",
              color: "#EE5448",
              icon: FileCode,
              href: "/tools",
            },
            {
              value: "29+",
              label: "File Formats",
              desc: "Office, camera RAW/HEIC, AV & code",
              color: "#2E67C8",
              icon: Settings2,
              href: "/convert",
            },
            {
              value: "100%",
              label: "Free Forever",
              desc: "No daily caps, watermarks, or logins",
              color: "#189B6E",
              icon: CheckCircle2,
              href: "/about",
            },
            {
              value: "0 Bytes",
              label: "Uploaded to Cloud",
              desc: "Runs locally in browser RAM & offline",
              color: "#4B53B8",
              icon: Lock,
              href: "/privacy",
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.label}
                href={stat.href}
                className="group flex flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-slate-300 hover:shadow-md transition-all"
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white mb-3"
                  style={{ backgroundColor: stat.color }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-2xl font-extrabold tracking-tight text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                  {stat.value}
                </span>
                <span className="mt-0.5 text-sm font-bold text-[#181A20]">
                  {stat.label}
                </span>
                <span className="mt-0.5 text-xs text-slate-500">{stat.desc}</span>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: "STEP 01",
              title: "Select a Tool or Drop Any File",
              desc: "Pick any of the 100+ tools above or drop your file directly into the smart detector. Formats and dimensions are analyzed locally in milliseconds.",
              icon: Upload,
              color: "#2E67C8",
            },
            {
              step: "STEP 02",
              title: "Customize Quality, DPI, or Security",
              desc: "Fine-tune compression ratios, page order, AES-128 passwords, 4K AI upscaling, audio bitrates, or live CSV/JSON previews right in your tab.",
              icon: Settings2,
              color: "#8B3DB8",
            },
            {
              step: "STEP 03",
              title: "Download Instantly with Zero Uploads",
              desc: "WebAssembly and WebGPU process your files directly on your device—no cloud queues, zero privacy risk, QR share support, and full offline PWA access.",
              icon: Download,
              color: "#189B6E",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: item.color }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-[11px] font-extrabold tracking-wider text-slate-400">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#181A20]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 7. Editorial Guide & Local WebAssembly vs Cloud Comparison ── */}
      <section
        aria-label="Why choose Switchr local WebAssembly file converter"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <article className="lg:col-span-6 rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#189B6E]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#189B6E]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Privacy-First Browser Architecture
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
            The Fastest Free Online File Converter &amp; PDF Suite—With Zero Cloud Uploads
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
            Traditional online file converters upload your sensitive legal PDFs, tax statements, iPhone HEIC photos, and proprietary spreadsheets to remote servers where files sit in queues and cloud buckets. <strong>Switchr (SwitchRX)</strong> eliminates that risk completely by running industrial-grade codecs—including <strong>FFmpeg WebAssembly</strong>, <strong>libheif</strong>, <strong>PDF-lib</strong>, and <strong>Real-ESRGAN WebGPU</strong>—directly inside your browser&apos;s local memory sandbox.
          </p>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
            Whether you need to <Link href="/convert/merge-pdf" className="font-semibold text-[#EE5448] hover:underline">merge and split PDF documents</Link>, <Link href="/compress" className="font-semibold text-[#EE5448] hover:underline">compress PDFs and images by up to 80%</Link>, <Link href="/convert/heic-to-jpg" className="font-semibold text-[#EE5448] hover:underline">convert iPhone HEIC photos to JPG or PDF</Link>, <Link href="/tools/enhance" className="font-semibold text-[#EE5448] hover:underline">upscale blurry images to 4K with AI</Link>, or <Link href="/convert/mp4-to-mp3" className="font-semibold text-[#EE5448] hover:underline">extract 320 kbps MP3 audio from video</Link>, processing starts in milliseconds with zero bandwidth overhead.
          </p>
        </article>

        <div className="lg:col-span-6 rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-x-auto">
          <h3 className="text-base sm:text-lg font-extrabold text-[#181A20] mb-3">
            Switchr Local WebAssembly vs. Cloud Converters
          </h3>
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-3 font-bold">Capability</th>
                <th className="py-2.5 px-3 font-bold text-[#189B6E]">Switchr (In-Browser)</th>
                <th className="py-2.5 pl-3 font-bold text-slate-400">Legacy Cloud Sites</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#181A20]">Data Privacy</td>
                <td className="py-2.5 px-3 font-semibold text-[#189B6E]">0 bytes uploaded (100% local)</td>
                <td className="py-2.5 pl-3 text-slate-500">Uploaded to third-party servers</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#181A20]">Conversion Speed</td>
                <td className="py-2.5 px-3 font-semibold text-[#189B6E]">Instant RAM &amp; WebGPU execution</td>
                <td className="py-2.5 pl-3 text-slate-500">Slow upload + queue + download</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#181A20]">Daily File Quotas</td>
                <td className="py-2.5 px-3 font-semibold text-[#189B6E]">Unlimited &amp; 100% free forever</td>
                <td className="py-2.5 pl-3 text-slate-500">2–3 free files/day + paywalls</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#181A20]">Offline Access</td>
                <td className="py-2.5 px-3 font-semibold text-[#189B6E]">Works offline via PWA cache</td>
                <td className="py-2.5 pl-3 text-slate-500">Fails without internet</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#181A20]">AI 4K Upscaling</td>
                <td className="py-2.5 px-3 font-semibold text-[#189B6E]">Built-in Real-ESRGAN neural engine</td>
                <td className="py-2.5 pl-3 text-slate-500">Paid credits &amp; watermarks</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ── 8. Popular Direct Format Converters (Crawl-Depth-1 Canonical Directory) ── */}
      <section aria-label="Popular direct file format converters" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#181A20]">
              Popular One-Click Format Converters ({PSEO_PAIRS.length} Dedicated Engines)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Jump straight to any dedicated format-to-format converter—statically optimized for instant browser execution.
            </p>
          </div>
          <Link
            href="/tools"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#EE5448] hover:underline"
          >
            <span>Open full HTML directory</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {PSEO_PAIRS.map((pair) => (
            <Link
              key={pair.slug}
              href={`/convert/${pair.slug}`}
              className="group flex items-center justify-between rounded-lg border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#181A20] shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-[#EE5448] hover:text-[#EE5448] transition-colors"
            >
              <span className="truncate">
                {pair.fromFormat} to {pair.toFormat}
              </span>
              <ArrowRight className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-[#EE5448] transition-colors" />
            </Link>
          ))}
        </div>
      </section>

      {/* ── 9. Frequently Asked Questions (Matches FAQPage Schema) ── */}
      <section aria-label="Frequently asked questions" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
              Frequently Asked Questions
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Everything you need to know about private in-browser file conversion, PDF security, and offline PWA usage.
            </p>
          </div>
          <Link
            href="/faq"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#EE5448] hover:underline"
          >
            <span>View all FAQs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {HOME_FAQS.map((item) => (
            <details
              key={item.question}
              className="group rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] open:border-slate-300"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                <span>{item.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

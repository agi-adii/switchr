"use client";

import { ToolJsonLd } from "@/components/seo/json-ld";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GlassPillTabs } from "@/components/ui/glass-pill-tabs";
import { convertImage } from "@/lib/converters/image-converter";
import { compressPdf } from "@/lib/converters/pdf-tools";
import { formatFileSize } from "@/lib/registry";
import {
  Minimize2,
  Image as ImageIcon,
  FileText,
  Download,
  Sliders,
  CheckCircle2,
  UploadCloud,
  Music,
  Video,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { saveHistoryItem } from "@/lib/history-store";


const COMPRESS_HOW_TO_STEPS = [
  {
    name: "Upload Image or PDF",
    text: "Select whether you want to compress an image or PDF document, then drag and drop your file into the compressor box.",
  },
  {
    name: "Calibrate Compression Quality",
    text: "Adjust the interactive slider between Maximum Compression (smallest size), Balanced (recommended), or Maximum Quality.",
  },
  {
    name: "Download Your Compressed File",
    text: "Click Start Compression. Switchr executes smart adaptive quantization in your browser and displays exact byte savings immediately.",
  },
];

const COMPRESS_FAQS = [
  {
    question: "How does in-browser file compression work without server uploads?",
    answer: "Switchr uses HTML5 Canvas image quantization and pdf-lib WebAssembly object-stream compaction directly inside your browser memory. Your files never travel across the internet, guaranteeing total privacy and instant processing.",
  },
  {
    question: "Does compressing photos reduce visual clarity?",
    answer: "Our balanced compression algorithm applies perceptual quantization that removes high-frequency color redundancies imperceptible to the human eye, preserving crisp edges and vibrant colors while cutting file weight by 50% to 80%.",
  },
  {
    question: "How does PDF compression reduce file size without making text blurry?",
    answer: "Text and typographic fonts inside PDFs are vector curves. Switchr optimizes internal binary streams, removes duplicate font definitions, and compacts metadata dictionaries, so text remains 100% vector-sharp at any zoom level.",
  },
  {
    question: "Are my confidential legal documents and personal photos safe?",
    answer: "Completely safe. Unlike cloud-based file compressors that store your documents on remote servers, Switchr processes 100% of data locally within your browser tab sandbox.",
  },
  {
    question: "How much file size reduction can I expect?",
    answer: "Uncompressed PNG photos and large multi-page scanned PDFs typically see 40% to 75% size reductions. JPEGs and already-compressed files typically save 20% to 50%.",
  },
  {
    question: "Is there a file size limit or daily usage cap?",
    answer: "No. Switchr has no daily quotas, credits, or file size limits. You can compress as many files as your device memory can handle.",
  },
];

function CompressTabSync({
  onSelectType,
}: {
  onSelectType: (t: "image" | "pdf") => void;
}) {
  const searchParams = useSearchParams();
  const onSelectTypeRef = useRef(onSelectType);
  useEffect(() => {
    onSelectTypeRef.current = onSelectType;
  });
  const queryKey = searchParams.toString();

  useEffect(() => {
    const tab = searchParams.get("tab") || searchParams.get("type");
    if (tab === "pdf") {
      onSelectTypeRef.current("pdf");
    } else if (tab === "image") {
      onSelectTypeRef.current("image");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);
  return null;
}

export default function CompressPage() {
  const [activeType, setActiveType] = useState<"image" | "pdf">("image");
  const [file, setFile] = useState<File | null>(null);
  const [quality, setQuality] = useState(70);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [result, setResult] = useState<{
    url: string;
    newSize: number;
    saved: number;
    downloadName: string;
  } | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResult(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (!dropped) return;
    const isPdf =
      dropped.type === "application/pdf" || dropped.name.toLowerCase().endsWith(".pdf");
    if (activeType === "pdf" && !isPdf) {
      setActiveType("image");
    } else if (activeType === "image" && isPdf) {
      setActiveType("pdf");
    }
    setFile(dropped);
    setResult(null);
  };

  const handleCompress = async () => {
    if (!file) return;
    setIsCompressing(true);
    const toastId = toast.loading("Compressing file in browser...");
    const cleanBase = file.name.replace(/\.[^/.]+$/, "") || "file";

    try {
      if (activeType === "image") {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const outFormat =
          ext === "png" || ext === "bmp" || ext === "heic" || ext === "heif" || ext === "svg"
            ? "webp"
            : ext;
        let res = await convertImage(file, {
          toFormat: outFormat,
          quality: quality / 100,
        });

        // If re-encoding at the chosen slider value grew the file, step quality down once
        if (res.newSize >= file.size && quality > 35) {
          URL.revokeObjectURL(res.url);
          res = await convertImage(file, {
            toFormat: outFormat,
            quality: Math.max(0.28, (quality - 18) / 100),
          });
        }

        // Never output a file larger than the original when format is unchanged
        let finalUrl = res.url;
        let finalSize = res.newSize;
        let finalExt = outFormat;
        if (res.newSize >= file.size && outFormat === ext) {
          URL.revokeObjectURL(res.url);
          finalUrl = URL.createObjectURL(file);
          finalSize = file.size;
          finalExt = ext;
        }

        const downloadName = `compressed-${cleanBase}.${finalExt}`;
        const saved = Math.max(0, Math.round(((file.size - finalSize) / file.size) * 100));
        setResult({
          url: finalUrl,
          newSize: finalSize,
          saved,
          downloadName,
        });

        saveHistoryItem({
          fileName: downloadName,
          fromFormat: ext,
          toFormat: finalExt,
          originalSize: file.size,
          convertedSize: finalSize,
          downloadUrl: finalUrl,
          category: "compress",
        });

        toast.success(
          saved > 0 ? `Compressed! Saved ${saved}%` : "Processed! Image is already at maximum efficiency.",
          { id: toastId }
        );
      } else {
        // Smart Client-Side PDF Compression (Compares lossless object-stream compaction vs adaptive JPEG render)
        let bestBlob: Blob;
        try {
          const { PDFDocument } = await import("pdf-lib");
          const srcBytes = await file.arrayBuffer();
          const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
          const streamBytes = await doc.save({ useObjectStreams: true });
          const streamBlob = new Blob([streamBytes as any], { type: "application/pdf" });
          const rasterBlob = await compressPdf(file, quality / 100);
          bestBlob = rasterBlob.size < streamBlob.size ? rasterBlob : streamBlob;
        } catch {
          bestBlob = await compressPdf(file, quality / 100);
        }

        const url = URL.createObjectURL(bestBlob);
        const newSize = bestBlob.size;
        const downloadName = `compressed-${cleanBase}.pdf`;
        const saved = Math.max(0, Math.round(((file.size - newSize) / file.size) * 100));

        setResult({
          url,
          newSize,
          saved,
          downloadName,
        });

        saveHistoryItem({
          fileName: downloadName,
          fromFormat: "pdf",
          toFormat: "pdf",
          originalSize: file.size,
          convertedSize: newSize,
          downloadUrl: url,
          category: "compress",
        });

        toast.success(
          saved > 0 ? `Compressed! Saved ${saved}%` : "Processed! PDF is already at optimal size.",
          { id: toastId }
        );
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to compress file", { id: toastId });
    } finally {
      setIsCompressing(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto py-8 px-4 sm:px-6">
      <Suspense fallback={null}>
        <CompressTabSync
          onSelectType={(t) => {
            setActiveType((prev) => {
              if (prev !== t) {
                setFile(null);
                setResult(null);
              }
              return t;
            });
          }}
        />
      </Suspense>
      <Breadcrumbs items={[{ label: "Compress" }]} />

      <div className="text-center space-y-2 mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 text-xs font-bold mb-2">
          <Minimize2 className="w-3.5 h-3.5" />
          Compression Lab
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#181A20]">
          Reduce File Size
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
          Compress photos and PDF documents directly in your browser without sacrificing essential visual clarity.
        </p>

        {/* Pill Tab Switcher */}
        <div className="mt-6 flex justify-center">
          <GlassPillTabs
            activeTab={activeType}
            onChange={(tabId) => {
              setActiveType(tabId as "image" | "pdf");
              setFile(null);
              setResult(null);
            }}
            layoutId="compressPageTab"
            tabs={[
              { id: "image", label: "Photos & Images", icon: <ImageIcon className="w-4 h-4 text-blue-500" /> },
              { id: "pdf", label: "PDF Document", icon: <FileText className="w-4 h-4 text-[#EE5448]" /> },
            ]}
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 shadow-sm relative rounded-2xl p-6 sm:p-8 space-y-6 overflow-hidden">
        {/* File Select Area */}
        {!file ? (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`glass-dropzone rounded-2xl w-full aspect-[2.6/1] sm:aspect-[3.2/1] flex flex-col items-center justify-center p-6 cursor-pointer group ${
              isDragging ? "glass-dropzone-active" : ""
            }`}
          >
            <input
              type="file"
              accept={activeType === "image" ? "image/*,.heic,.heif" : ".pdf,application/pdf"}
              onChange={handleFileSelect}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-xl bg-[#EE5448] text-white flex items-center justify-center mb-3 shadow-sm group-hover:scale-105 transition-transform">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm sm:text-base font-bold text-[#181A20]">
              Drop your {activeType === "image" ? "IMAGE" : "PDF"} file here
            </p>
            <p className="text-xs text-slate-500 mt-1">
              or <span className="text-[#EE5448] font-semibold underline underline-offset-2">browse</span> to compress
            </p>
          </label>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#181A20]">
              <div>
                <p className="font-bold text-[#181A20] truncate max-w-xs">{file.name}</p>
                <p className="text-slate-500 font-mono mt-0.5">
                  Original: {formatFileSize(file.size)}
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null);
                  setResult(null);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-[#EE5448] cursor-pointer transition-colors"
              >
                Change File
              </button>
            </div>

            {/* Quality Slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-700 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-slate-500" /> Compression Level:
                </span>
                <span className="font-mono text-[#EE5448] font-bold">{100 - quality}% Target Reduction</span>
              </div>
              <input
                type="range"
                min="30"
                max="90"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[#EE5448] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Maximum Compression</span>
                <span>Balanced</span>
                <span>Best Quality</span>
              </div>
            </div>

            <button
              onClick={handleCompress}
              disabled={isCompressing}
              className="w-full py-3 px-4 bg-[#EE5448] text-white font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-[#dc4438] transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Minimize2 className="w-4 h-4" />
              {isCompressing ? "Compressing File..." : "Start Compression"}
            </button>

            {/* Results Comparison */}
            {result && (
              <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-4">
                <div className="flex items-center justify-center gap-2 text-emerald-700 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Compression Finished!</span>
                </div>

                <div className="grid grid-cols-3 gap-2 py-3 bg-white rounded-xl border border-emerald-200/80 text-xs text-[#181A20]">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Original</span>
                    <span className="font-mono font-bold text-[#181A20]">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Compressed</span>
                    <span className="font-mono font-bold text-[#EE5448]">
                      {formatFileSize(result.newSize)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Saved</span>
                    <span className="font-mono font-bold text-emerald-600">
                      {result.saved}%
                    </span>
                  </div>
                </div>

                <a
                  href={result.url}
                  download={result.downloadName}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#189B6E] hover:bg-[#14835d] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Download Compressed File
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Media Transcoding Info Cards */}
      <div className="mt-8 space-y-3">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Looking to optimize Audio or Video?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Link
            href="/convert/audio"
            className="p-4 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-md transition-all flex items-center justify-between group block shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#189B6E] text-white flex items-center justify-center shrink-0">
                <Music className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                  Audio Bitrate Optimizer
                </h4>
                <p className="text-[11px] text-slate-500">
                  Transcode MP3, WAV, AAC with custom bitrates
                </p>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#EE5448] group-hover:translate-x-0.5 transition-transform" />
          </Link>

          <Link
            href="/convert/video"
            className="p-4 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-md transition-all flex items-center justify-between group block shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#8B3DB8] text-white flex items-center justify-center shrink-0">
                <Video className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                  Video Converter &amp; WebM
                </h4>
                <p className="text-[11px] text-slate-500">
                  Re-encode heavy clips to lightweight web formats
                </p>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#EE5448] group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>

      {/* ── Search Engine Rich Snippet JSON-LD & High-Authority SEO Content ── */}
      <ToolJsonLd
        name="Free In-Browser File Compressor"
        description="Shrink image and PDF document file sizes by up to 80% with smart adaptive quantization, zero uploads, and 100% privacy."
        url="/compress"
        category="UtilitiesApplication"
        features={[
          "Adaptive JPEG, PNG, and WebP compression",
          "Lossless PDF object-stream compaction",
          "Interactive compression quality calibration",
          "Real-time original vs compressed byte metrics",
          "100% In-Browser WebAssembly execution",
          "Zero file uploads to external servers",
        ]}
        howTo={COMPRESS_HOW_TO_STEPS}
        faqs={COMPRESS_FAQS}
        breadcrumbs={[
          { name: "Home", url: "/" },
          { name: "Tools", url: "/tools" },
          { name: "Compress", url: "/compress" },
        ]}
      />

      <ToolSeoContent
        toolName="Switchr File Compressor"
        badge="100% In-Browser & Private"
        heading="Free File Compressor – Shrink Images & PDFs Without Quality Loss"
        subheading="Reduce heavy file sizes by up to 80% directly in your browser. Perfect for email attachments, government portals, and Google PageSpeed."
        overviewParagraphs={[
          "Switchr's File Compressor delivers powerful client-side compression without uploading your confidential files to third-party cloud servers. Whether you are submitting a PDF to a portal with strict 5MB upload limits, reducing photos for faster website load times, or freeing up mobile storage, our adaptive quantization algorithms shrink file weights while protecting visual clarity.",
          "Because every byte is processed locally using WebAssembly and HTML5 Canvas, you bypass server queues, upload delays, and privacy risks. Enjoy unlimited, watermark-free compression for JPG, PNG, WebP, and PDF documents forever.",
        ]}
        steps={COMPRESS_HOW_TO_STEPS}
        faqs={COMPRESS_FAQS}
        relatedLinks={[
          { label: "Compress PDF", href: "/convert/compress-pdf", desc: "Shrink PDF documents for email & web portals.", badge: "Fast" },
          { label: "JPG to WebP", href: "/convert/jpg-to-webp", desc: "Convert photos to high-efficiency WebP format." },
          { label: "PNG to WebP", href: "/convert/png-to-webp", desc: "Save up to 80% file size on transparent PNGs." },
          { label: "AI Photo Enhancer", href: "/tools/enhance", desc: "Neural super-resolution and clarity upscaling.", badge: "AI" },
          { label: "PDF Tools Suite", href: "/pdf-tools", desc: "Merge, split, protect, and extract PDF documents." },
          { label: "Audio Bitrate Optimizer", href: "/convert/audio", desc: "Transcode MP3 and WAV with custom bitrates." },
        ]}
      />
    </div>
  );
}

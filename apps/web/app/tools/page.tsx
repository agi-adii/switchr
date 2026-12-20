"use client";

import { ToolJsonLd } from "@/components/seo/json-ld";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  FileImage,
  FileText,
  Video,
  Music,
  Archive,
  FileCode,
  ArrowRight,
  Sparkles,
  Layers,
  Crop,
} from "lucide-react";
import { PSEO_PAIRS } from "@/lib/pseo-registry";
import { motion, type Variants } from "framer-motion";

const smoothEase = [0.16, 1, 0.3, 1] as const;

const TOOL_GROUPS = [
  {
    category: "Image Tools",
    badge: "Visual & Photos",
    tools: [
      { name: "AI Photo Enhancer", desc: "Real-ESRGAN neural super-resolution, dynamic range & tone calibration", href: "/tools/enhance", icon: Sparkles, iconBg: "#8B3DB8", tag: "AI" },
      { name: "Crop & Rotate Image", desc: "Crop, rotate and flip photos with square, 16:9 and passport presets", href: "/tools/crop", icon: Crop, iconBg: "#0284C7", tag: "NEW" },
      { name: "Image Converter", desc: "Convert JPG, PNG, WEBP, SVG, and BMP", href: "/convert/images", icon: FileImage, iconBg: "#2E67C8" },
      { name: "Image Compressor", desc: "Reduce photo file sizes with smart adaptive compression", href: "/compress", icon: FileImage, iconBg: "#189B6E" },
      { name: "Image to PDF", desc: "Compile single or multiple photos into PDF", href: "/pdf-tools?tab=images", icon: FileText, iconBg: "#E6A825" },
    ],
  },
  {
    category: "PDF Tools",
    badge: "Documents",
    tools: [
      { name: "PDF to Image", desc: "Extract high-resolution PNG, JPG, or WebP images", href: "/pdf-tools?tab=pdfToImage", icon: FileImage, iconBg: "#EE5D4E" },
      { name: "Multi-Image to PDF", desc: "Compile photos and HEIC scans into a polished PDF", href: "/pdf-tools?tab=images", icon: FileText, iconBg: "#EE5448" },
      { name: "Password Protect PDF", desc: "Encrypt and secure PDF documents with custom passwords", href: "/pdf-tools?tab=protect", icon: FileText, iconBg: "#4B53B8" },
      { name: "Unlock PDF", desc: "Remove passwords and security restrictions from PDFs", href: "/pdf-tools?tab=unlock", icon: FileText, iconBg: "#0EA5E9" },
      { name: "Text to PDF", desc: "Create clean PDF documents from plain text", href: "/pdf-tools?tab=text", icon: FileText, iconBg: "#2E67C8" },
      { name: "Compress PDF", desc: "Reduce PDF document file size with calibrated quality", href: "/compress?tab=pdf", icon: FileText, iconBg: "#189B6E" },
    ],
  },
  {
    category: "Media Tools",
    badge: "Audio & Video",
    tools: [
      { name: "Audio Converter", desc: "Convert MP3, WAV, AAC, and more", href: "/convert/audio", icon: Music, iconBg: "#189B6E" },
      { name: "Video Converter", desc: "Convert MP4, WebM, MOV, and MKV", href: "/convert/video", icon: Video, iconBg: "#8B3DB8" },
      { name: "Video to MP3", desc: "Extract audio sound from video clips", href: "/convert/mp4-to-mp3", icon: Music, iconBg: "#0284C7" },
      { name: "Video to GIF", desc: "Make short animated GIF loops", href: "/convert/video-to-gif", icon: Video, iconBg: "#E11D48" },
    ],
  },
  {
    category: "File & Archive Tools",
    badge: "Packaging",
    tools: [
      { name: "ZIP Creator", desc: "Package multiple files into a clean archive", href: "/tools/archive?tab=create", icon: Archive, iconBg: "#E26A2C" },
      { name: "ZIP Extractor", desc: "Unpack and inspect ZIP files in browser", href: "/tools/archive?tab=extract", icon: Archive, iconBg: "#4B53B8" },
    ],
  },
  {
    category: "Data Tools",
    badge: "Code & Structured",
    tools: [
      { name: "JSON to CSV", desc: "Convert JSON array to spreadsheet rows", href: "/convert/json-to-csv", icon: FileCode, iconBg: "#1D7D44" },
      { name: "CSV to JSON", desc: "Convert spreadsheet tables to JSON", href: "/convert/csv-to-json", icon: FileCode, iconBg: "#2E67C8" },
      { name: "XML Converter", desc: "Convert XML structure into clean JSON", href: "/convert/xml-to-json", icon: FileCode, iconBg: "#7C3AED" },
    ],
  },
];

const containerVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.07 },
  },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: smoothEase },
  },
};

const groupVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: smoothEase },
  },
};


const TOOLS_HOW_TO_STEPS = [
  {
    name: "Select Desired Tool",
    text: "Browse our directory of in-browser tools: AI Photo Enhancer, PDF Suite, File Compressor, Archive Studio, or Multi-Format Converters.",
  },
  {
    name: "Upload Files Instantly",
    text: "Drag and drop your photos, videos, audio tracks, PDFs, or data spreadsheets directly into the tool.",
  },
  {
    name: "Download Locally Processed Results",
    text: "Experience near-instant processing via WebAssembly with zero file uploads to any cloud server.",
  },
];

const TOOLS_FAQS = [
  {
    question: "Are all Switchr tools completely free to use?",
    answer: "Yes, 100% free forever. There are no subscriptions, daily quotas, credit tokens, or promotional watermarks.",
  },
  {
    question: "How does Switchr guarantee 100% data privacy?",
    answer: "Every computation, conversion, compression, and neural network inference executes entirely inside your browser memory sandbox using WebAssembly, WebGPU, and HTML5 Canvas. Your files never leave your device.",
  },
  {
    question: "Do Switchr tools work without an active internet connection?",
    answer: "Yes! Switchr is built as a Progressive Web App (PWA). Once cached in your browser, core converter engines and tools work completely offline.",
  },
  {
    question: "What are the file size limits for conversion and compression?",
    answer: "Switchr has no arbitrary file caps. Processing capacity is determined solely by your computer or phone's available RAM memory.",
  },
  {
    question: "What formats and codecs are supported?",
    answer: "Over 200 formats across images (WebP, PNG, JPG, AVIF, HEIC, SVG), video (MP4, WebM, MOV, MKV, GIF), audio (MP3, WAV, FLAC, OGG, AAC), documents (PDF, DOCX, PPTX), archives (ZIP, TAR), and data (JSON, CSV, XML).",
  },
];

export default function ToolsDirectoryPage() {
  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6">
      <Breadcrumbs items={[{ label: "Tools" }]} />

      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="text-center space-y-2 mb-10"
      >
        <motion.div
          initial={false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.06 }}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-[#EE5448] text-xs font-bold mb-2 shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#EE5448]" />
          Complete Tool Index
        </motion.div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#181A20]">
          All SwitchRX Tools
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
          Every tool is completely free, runs client-side fast, and requires zero account creation.
        </p>
      </motion.div>

      <div className="space-y-12 mb-12">
        {TOOL_GROUPS.map((group, gi) => (
          <motion.div
            key={group.category}
            variants={groupVariants}
            initial={false}
            whileInView="show"
            viewport={{ once: true, margin: "-50px" }}
            transition={{ delay: gi * 0.04 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200/90 pb-2.5">
              <h2 className="text-base sm:text-lg font-extrabold text-[#181A20] tracking-tight flex items-center gap-2">
                <span>{group.category}</span>
                {group.badge && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                    {group.badge}
                  </span>
                )}
              </h2>
              <span className="text-xs font-semibold text-slate-500">
                {group.tools.length} tools
              </span>
            </div>

            <motion.div
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4"
              variants={containerVariants}
              initial={false}
              whileInView="show"
              viewport={{ once: true, margin: "-30px" }}
            >
              {group.tools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <motion.div
                    key={tool.name}
                    variants={cardVariants}
                  >
                    <Link
                      href={tool.href}
                      className="p-5 bg-white border border-slate-200/90 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between group block h-full"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div
                            style={{ backgroundColor: tool.iconBg }}
                            className="w-10 h-10 rounded-lg text-white flex items-center justify-center shrink-0"
                          >
                            <Icon className="w-5 h-5 text-white" strokeWidth={2} />
                          </div>
                          {tool.tag && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#EE5448]/10 text-[#EE5448]">
                              {tool.tag}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-[15px] font-bold text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                            {tool.name}
                          </h3>
                          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed line-clamp-2">
                            {tool.desc}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600 group-hover:text-[#EE5448] transition-colors">
                        <span>Open Tool</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#EE5448] group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          </motion.div>
        ))}
      </div>

      {/* ── HTML Sitemap Directory: All Dedicated Conversion Pairs ── */}
      <section className="pt-8 border-t border-border space-y-4" aria-label="Conversion Directory">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary" />
          <h2 className="text-xl font-bold text-foreground">
            Direct Format Conversion Pages (HTML Directory)
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Index of dedicated single-purpose converter engines. Statically rendered with in-browser WebAssembly execution.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {PSEO_PAIRS.map((pair) => (
            <Link
              key={pair.slug}
              href={`/convert/${pair.slug}`}
              className="p-3.5 rounded-2xl bg-card border border-border hover:border-primary/50 hover:bg-muted/40 transition-all text-center group block shadow-xs"
            >
              <span className="text-xs font-bold text-foreground block group-hover:text-primary transition-colors">
                {pair.fromFormat} &rarr; {pair.toFormat}
              </span>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                {pair.category.toUpperCase()} • Free
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Search Engine Rich Snippet JSON-LD & High-Authority SEO Content ── */}
      <ToolJsonLd
        name="Free In-Browser File Tools & PDF Utilities Directory"
        description="Comprehensive directory of free in-browser file utilities: AI photo enhancer, PDF editor, smart compression, and multi-format converters."
        url="/tools"
        category="UtilitiesApplication"
        features={[
          "AI Photo Enhancer & 4K Upscaler (Real-ESRGAN)",
          "Complete PDF Management Suite (Merge, Split, Protect, Unlock)",
          "Smart File Compressor (Images & PDFs)",
          "ZIP & TAR Archive Studio",
          "Universal Media & Data Converters",
          "100% In-Browser execution with zero server uploads",
        ]}
        howTo={TOOLS_HOW_TO_STEPS}
        faqs={TOOLS_FAQS}
        breadcrumbs={[
          { name: "Home", url: "/" },
          { name: "Tools", url: "/tools" },
        ]}
      />

      <ToolSeoContent
        toolName="Switchr Utilities Suite"
        badge="100% In-Browser & Private"
        heading="Free Online File Tools & PDF Utilities Directory"
        subheading="A complete collection of client-side productivity utilities powered by WebAssembly, WebGPU, and modern web standards."
        overviewParagraphs={[
          "Switchr brings professional-grade desktop utility features into a fast, beautiful, and completely private web application. Whether you need neural super-resolution to restore old family photographs, enterprise PDF encryption to secure legal agreements, lossless file compression to meet email limits, or quick data formatting between JSON and CSV, you can accomplish it all in your browser.",
          "By processing every file locally on your device hardware, Switchr eliminates cloud storage risks, subscription fees, and slow network upload bottlenecks. Bookmark this directory or install Switchr as a Progressive Web App (PWA) to keep essential productivity tools at your fingertips anywhere, even offline.",
        ]}
        steps={TOOLS_HOW_TO_STEPS}
        faqs={TOOLS_FAQS}
        relatedLinks={[
          { label: "AI Photo Enhancer", href: "/tools/enhance", desc: "4K neural upscaler & tone restoration.", badge: "AI" },
          { label: "PDF Tools Suite", href: "/pdf-tools", desc: "Merge, split, protect, and extract PDF pages.", badge: "Top" },
          { label: "Smart File Compressor", href: "/compress", desc: "Shrink image and PDF files by up to 80%." },
          { label: "Archive Studio", href: "/tools/archive", desc: "Unpack and create ZIP archives." },
          { label: "Image Converter", href: "/convert/images", desc: "Transform WebP, PNG, JPG, and HEIC photos." },
          { label: "Video Converter", href: "/convert/video", desc: "Convert MP4, WebM, MOV, and GIFs." },
        ]}
      />
    </div>
  );
}

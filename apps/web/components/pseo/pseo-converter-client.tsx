"use client";

import { useState } from "react";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ConverterTemplate, type ConvertResult } from "@/components/converter-template";
import { convertImage } from "@/lib/converters/image-converter";
import {
  imagesToPdf,
  pdfToImages,
  createImagesZip,
  protectPdf,
  unlockPdf,
  compressPdf,
} from "@/lib/converters/pdf-tools";
import {
  presentationToPdf,
  presentationToDocx,
  presentationToText,
  presentationToHtml,
  docxToPdf,
  docxToText,
  docxToHtml,
} from "@/lib/converters/presentation-converter";
import { extractCleanTextFromHtml, htmlToPdf } from "@/lib/converters/unicode-pdf-renderer";
import { jsonToCsv, csvToJson, jsonToXml, xmlToJson } from "@/lib/converters/data-converter";
import { loadFfmpeg, convertFile } from "@/lib/ffmpeg";
import { convertVideoToGif } from "@/lib/converters/video-gif-converter";
import { PseoConversionPair, getRelatedPseoPairs } from "@/lib/pseo-registry";
import {
  ShieldCheck,
  Zap,
  Lock,
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  Sparkles,
  HelpCircle,
  FileCheck,
  Layers,
  Key,
  Eye,
  EyeOff,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  pair: PseoConversionPair;
}

function parsePageRange(rangeStr: string, maxPages: number): number[] {
  const indices = new Set<number>();
  const parts = rangeStr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes("-")) {
      const [startRaw, endRaw] = part.split("-").map((n) => parseInt(n.trim(), 10));
      if (!isNaN(startRaw) && !isNaN(endRaw)) {
        const lo = Math.max(1, Math.min(startRaw, endRaw));
        const hi = Math.min(maxPages, Math.max(startRaw, endRaw));
        for (let p = lo; p <= hi; p++) {
          indices.add(p - 1);
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= maxPages) {
        indices.add(p - 1);
      }
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export function PseoConverterClient({ pair }: Props) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Video to GIF options
  const [gifPreset, setGifPreset] = useState<"original" | "high" | "balanced" | "small">("original");
  const [gifDuration, setGifDuration] = useState<number>(15);
  const [gifLoop, setGifLoop] = useState<boolean>(true);

  // Split PDF options
  const [splitMode, setSplitMode] = useState<"all" | "range">("all");
  const [splitRange, setSplitRange] = useState<string>("1");

  // Protect & Unlock PDF options
  const [pdfPassword, setPdfPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [allowPrint, setAllowPrint] = useState<boolean>(true);
  const [allowCopy, setAllowCopy] = useState<boolean>(true);

  const isMultiFileTool =
    pair.slug === "merge-pdf" ||
    pair.slug === "create-zip" ||
    pair.slug === "jpg-to-pdf" ||
    pair.slug === "png-to-pdf" ||
    pair.slug === "webp-to-pdf" ||
    pair.slug === "heic-to-pdf" ||
    pair.slug === "svg-to-pdf";

  const handleConvertMultiple = async (
    files: File[],
    toFormat: string,
    onProgress: (p: number) => void
  ): Promise<ConvertResult> => {
    if (pair.slug === "merge-pdf") {
      const { PDFDocument } = await import("pdf-lib");
      const mergedPdf = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        const bytes = await files[i].arrayBuffer();
        const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copied = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach((page) => mergedPdf.addPage(page));
        onProgress(0.2 + (0.7 * (i + 1)) / files.length);
      }
      const outBytes = await mergedPdf.save({ useObjectStreams: false });
      onProgress(1.0);
      const blob = new Blob([outBytes as any], { type: "application/pdf" });
      return {
        url: URL.createObjectURL(blob),
        newSize: blob.size,
        downloadName: "switchr-merged.pdf",
      };
    }

    if (pair.slug === "create-zip") {
      const { createZip } = await import("@/lib/converters/archive-tools");
      onProgress(0.3);
      const zipBlob = await createZip(
        files.map((f) => ({ name: f.name, file: f })),
        (pct) => onProgress(0.3 + (0.65 * pct) / 100)
      );
      onProgress(1.0);
      return {
        url: URL.createObjectURL(zipBlob),
        newSize: zipBlob.size,
        downloadName: "switchr-archive.zip",
      };
    }

    if (pair.slug === "jpg-to-pdf" || toFormat.toLowerCase() === "pdf") {
      const pdfBlob = await imagesToPdf(
        files,
        { pageSize: files.length === 1 ? "original" : "a4" },
        onProgress
      );
      return {
        url: URL.createObjectURL(pdfBlob),
        newSize: pdfBlob.size,
        downloadName:
          files.length > 1
            ? "switchr-compiled-images.pdf"
            : `${files[0].name.replace(/\.[^/.]+$/, "")}.pdf`,
      };
    }

    return handleConvert(files[0], toFormat, onProgress);
  };

  const handleConvert = async (
    file: File,
    toFormat: string,
    onProgress: (p: number) => void
  ): Promise<ConvertResult> => {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const targetFmt = toFormat.toLowerCase();
    const cleanBase = file.name.replace(/\.[^/.]+$/, "") || "document";
    const isPpt =
      ext === "pptx" ||
      ext === "ppt" ||
      ext === "ppsx" ||
      ext === "pps" ||
      ext === "potx" ||
      pair.fromFormat.toLowerCase().includes("ppt");
    const isDocx = ext === "docx";
    const isHtml = ext === "html" || ext === "htm";
    const isDataExt = ext === "json" || ext === "csv" || ext === "xml";

    // 1. Structured Data Conversions (JSON <-> CSV <-> XML <-> TXT)
    if (pair.category === "data" || isDataExt) {
      const rawText = await file.text();
      onProgress(0.45);
      const srcFmt = isDataExt ? ext : pair.fromFormat.toLowerCase();

      const normalizeDataRows = (): any => {
        if (srcFmt === "json") return JSON.parse(rawText);
        if (srcFmt === "csv") return csvToJson(rawText);
        if (srcFmt === "xml") {
          const parsed = xmlToJson(rawText);
          const rootVal =
            parsed && typeof parsed === "object" ? Object.values(parsed)[0] : parsed;
          if (
            rootVal &&
            typeof rootVal === "object" &&
            !Array.isArray(rootVal) &&
            Object.keys(rootVal).length === 1
          ) {
            return Object.values(rootVal)[0];
          }
          return rootVal;
        }
        return rawText;
      };

      if (targetFmt === "csv") {
        const csvStr =
          srcFmt === "json"
            ? jsonToCsv(rawText)
            : srcFmt === "csv"
            ? rawText
            : jsonToCsv(JSON.stringify(normalizeDataRows()));
        onProgress(1.0);
        const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.csv`,
        };
      }

      if (targetFmt === "json") {
        const jsonVal =
          srcFmt === "csv"
            ? csvToJson(rawText)
            : srcFmt === "xml"
            ? xmlToJson(rawText)
            : JSON.parse(rawText);
        onProgress(1.0);
        const blob = new Blob([JSON.stringify(jsonVal, null, 2)], {
          type: "application/json;charset=utf-8;",
        });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.json`,
        };
      }

      if (targetFmt === "xml") {
        const xmlStr =
          srcFmt === "json"
            ? jsonToXml(rawText)
            : srcFmt === "xml"
            ? rawText
            : jsonToXml(JSON.stringify(normalizeDataRows()), "records");
        onProgress(1.0);
        const blob = new Blob([xmlStr], { type: "application/xml;charset=utf-8;" });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.xml`,
        };
      }

      // Plain text export of structured data
      onProgress(1.0);
      const blob = new Blob([rawText], { type: "text/plain;charset=utf-8;" });
      return {
        url: URL.createObjectURL(blob),
        newSize: blob.size,
        downloadName: `${cleanBase}.txt`,
      };
    }

    // 1b. Office, HTML & Text Document Conversions (DOCX / PPTX / PPT / HTML / TXT)
    if (isDocx) {
      if (targetFmt === "pdf") {
        const pdfBlob = await docxToPdf(file, onProgress);
        return {
          url: URL.createObjectURL(pdfBlob),
          newSize: pdfBlob.size,
          downloadName: `${cleanBase}.pdf`,
        };
      }
      if (targetFmt === "html") {
        onProgress(0.4);
        const htmlStr = await docxToHtml(file);
        onProgress(1.0);
        const blob = new Blob([htmlStr], { type: "text/html;charset=utf-8;" });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.html`,
        };
      }
      if (targetFmt === "txt") {
        onProgress(0.4);
        const txt = await docxToText(file);
        onProgress(1.0);
        const blob = new Blob([txt], { type: "text/plain;charset=utf-8;" });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.txt`,
        };
      }
    }

    if (isPpt && (targetFmt === "txt" || targetFmt === "html")) {
      onProgress(0.35);
      if (targetFmt === "html") {
        const htmlStr = await presentationToHtml(file);
        onProgress(1.0);
        const blob = new Blob([htmlStr], { type: "text/html;charset=utf-8;" });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.html`,
        };
      }
      const txtStr = await presentationToText(file);
      onProgress(1.0);
      const blob = new Blob([txtStr], { type: "text/plain;charset=utf-8;" });
      return {
        url: URL.createObjectURL(blob),
        newSize: blob.size,
        downloadName: `${cleanBase}.txt`,
      };
    }

    if (isHtml || ext === "txt") {
      onProgress(0.35);
      const rawContent = await file.text();

      if (isHtml && targetFmt === "pdf") {
        const pdfBlob = await htmlToPdf(rawContent, onProgress);
        return {
          url: URL.createObjectURL(pdfBlob),
          newSize: pdfBlob.size,
          downloadName: `${cleanBase}.pdf`,
        };
      }

      const plainText = isHtml ? extractCleanTextFromHtml(rawContent) || rawContent : rawContent;

      if (targetFmt === "pdf") {
        const { textToPdf } = await import("@/lib/converters/pdf-tools");
        onProgress(0.75);
        const pdfBlob = await textToPdf(plainText, cleanBase);
        onProgress(1.0);
        return {
          url: URL.createObjectURL(pdfBlob),
          newSize: pdfBlob.size,
          downloadName: `${cleanBase}.pdf`,
        };
      }

      if (targetFmt === "docx") {
        const { Document, Packer, Paragraph, TextRun } = await import("docx");
        const paragraphs = plainText
          .split(/\r?\n/)
          .map((line) => new Paragraph({ children: [new TextRun({ text: line, size: 22 })] }));
        const doc = new Document({ sections: [{ properties: {}, children: paragraphs }] });
        const docxBlob = await Packer.toBlob(doc);
        onProgress(1.0);
        return {
          url: URL.createObjectURL(docxBlob),
          newSize: docxBlob.size,
          downloadName: `${cleanBase}.docx`,
        };
      }

      if (targetFmt === "html") {
        const outHtml = isHtml
          ? rawContent
          : `<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>${cleanBase}</title></head><body style="font-family:Inter,system-ui,sans-serif;max-width:800px;margin:40px auto;line-height:1.65;padding:0 20px;"><pre style="white-space:pre-wrap;font-family:inherit;">${plainText
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")}</pre></body></html>`;
        onProgress(1.0);
        const blob = new Blob([outHtml], { type: "text/html;charset=utf-8;" });
        return {
          url: URL.createObjectURL(blob),
          newSize: blob.size,
          downloadName: `${cleanBase}.html`,
        };
      }

      onProgress(1.0);
      const blob = new Blob([plainText], { type: "text/plain;charset=utf-8;" });
      return {
        url: URL.createObjectURL(blob),
        newSize: blob.size,
        downloadName: `${cleanBase}.txt`,
      };
    }

    // 2. Protect PDF (128-bit Encryption)
    if (pair.slug === "protect-pdf") {
      if (!pdfPassword.trim()) {
        throw new Error("Please enter a password in Options & Settings before encrypting your PDF.");
      }
      const protectedBlob = await protectPdf(
        file,
        {
          userPassword: pdfPassword,
          permissions: { print: allowPrint, copy: allowCopy },
        },
        onProgress
      );
      return {
        url: URL.createObjectURL(protectedBlob),
        newSize: protectedBlob.size,
        downloadName: `${cleanBase}-protected.pdf`,
      };
    }

    // 3. Unlock PDF (Decrypt & Strip Restrictions)
    if (pair.slug === "unlock-pdf") {
      const unlockedBlob = await unlockPdf(file, pdfPassword, onProgress);
      if (toFormat.toLowerCase() === "jpg" || toFormat.toLowerCase() === "png") {
        const unlockedFile = new File([unlockedBlob], `${cleanBase}.pdf`, {
          type: "application/pdf",
        });
        const imgFmt = toFormat.toLowerCase() === "jpg" ? "jpeg" : "png";
        const pages = await pdfToImages(unlockedFile, { format: imgFmt, scale: 2.0, quality: 1.0 });
        if (pages.length === 1) {
          return {
            url: pages[0].dataUrl,
            newSize: pages[0].blob.size,
            downloadName: `${cleanBase}-page-1.${toFormat.toLowerCase()}`,
          };
        }
        const zipBlob = await createImagesZip(pages, cleanBase, imgFmt);
        return {
          url: URL.createObjectURL(zipBlob),
          newSize: zipBlob.size,
          downloadName: `${cleanBase}-unlocked-pages.zip`,
        };
      }
      return {
        url: URL.createObjectURL(unlockedBlob),
        newSize: unlockedBlob.size,
        downloadName: `${cleanBase}-unlocked.pdf`,
      };
    }

    // 4. Compress PDF (Smart Stream Compaction + Adaptive Render Comparison)
    if (pair.slug === "compress-pdf" && ext === "pdf") {
      onProgress(0.25);
      const { PDFDocument } = await import("pdf-lib");
      const bytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const streamBytes = await doc.save({ useObjectStreams: true });
      const streamBlob = new Blob([streamBytes as any], { type: "application/pdf" });

      let bestBlob = streamBlob;
      try {
        const quantizedBlob = await compressPdf(file, 0.72, (p) =>
          onProgress(0.3 + 0.65 * p)
        );
        if (quantizedBlob.size < bestBlob.size) {
          bestBlob = quantizedBlob;
        }
      } catch {
        // Keep lossless stream-compacted PDF if canvas pdfjs render is unavailable
      }
      onProgress(1.0);
      return {
        url: URL.createObjectURL(bestBlob),
        newSize: bestBlob.size,
        downloadName: `${cleanBase}-compressed.pdf`,
      };
    }

    // 5. Split PDF (All Pages to Separate PDFs in ZIP, or Custom Page Range to Single PDF)
    if (pair.slug === "split-pdf" && ext === "pdf") {
      onProgress(0.2);
      const { PDFDocument } = await import("pdf-lib");
      const bytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const totalPages = doc.getPageCount();

      if (totalPages === 0) {
        throw new Error("This PDF contains no pages to split.");
      }

      if (splitMode === "all" && totalPages > 1) {
        const JSZipModule = await import("jszip");
        const JSZip = JSZipModule.default || JSZipModule;
        const zip = new JSZip();

        for (let p = 0; p < totalPages; p++) {
          const singleDoc = await PDFDocument.create();
          const [copiedPage] = await singleDoc.copyPages(doc, [p]);
          singleDoc.addPage(copiedPage);
          const pageBytes = await singleDoc.save({ useObjectStreams: false });
          zip.file(`${cleanBase}-page-${p + 1}.pdf`, pageBytes);
          onProgress(0.2 + (0.7 * (p + 1)) / totalPages);
        }

        const zipBlob = await zip.generateAsync({ type: "blob" });
        onProgress(1.0);
        return {
          url: URL.createObjectURL(zipBlob),
          newSize: zipBlob.size,
          downloadName: `${cleanBase}-split-pages.zip`,
        };
      }

      const targetIndices =
        splitMode === "range" ? parsePageRange(splitRange, totalPages) : [0];
      if (targetIndices.length === 0) {
        throw new Error(
          `Invalid page range "${splitRange}". Enter page numbers between 1 and ${totalPages} (e.g. 1-3, 5).`
        );
      }

      const newDoc = await PDFDocument.create();
      const copiedPages = await newDoc.copyPages(doc, targetIndices);
      copiedPages.forEach((p) => newDoc.addPage(p));
      onProgress(0.85);
      const pdfBytes = await newDoc.save({ useObjectStreams: false });
      onProgress(1.0);
      const blob = new Blob([pdfBytes as any], { type: "application/pdf" });
      return {
        url: URL.createObjectURL(blob),
        newSize: blob.size,
        downloadName: `${cleanBase}-extracted.pdf`,
      };
    }

    // 6. Text to PDF
    if (pair.slug === "text-to-pdf" || (ext === "txt" && toFormat.toLowerCase() === "pdf")) {
      const { textToPdf } = await import("@/lib/converters/pdf-tools");
      onProgress(0.3);
      const text = await file.text();
      onProgress(0.7);
      const pdfBlob = await textToPdf(text, cleanBase);
      onProgress(1.0);
      return {
        url: URL.createObjectURL(pdfBlob),
        newSize: pdfBlob.size,
        downloadName: `${cleanBase}.pdf`,
      };
    }

    // 7. Extract ZIP (Unpacks ALL files with individual download links)
    if (pair.slug === "extract-zip") {
      const { extractZip } = await import("@/lib/converters/archive-tools");
      onProgress(0.35);
      const entries = await extractZip(file, (pct) => onProgress(0.35 + (0.6 * pct) / 100));
      onProgress(1.0);
      if (entries.length === 0) {
        throw new Error("This ZIP archive appears to be empty.");
      }
      const mapped = entries.map((e) => ({
        name: e.name,
        size: e.size,
        url: URL.createObjectURL(e.blob),
      }));
      return {
        url: mapped[0].url,
        newSize: entries.reduce((sum, e) => sum + e.size, 0),
        downloadName: mapped[0].name.split("/").pop() || mapped[0].name,
        extractedFiles: mapped,
      };
    }

    // 8. Single-file fallback for create-zip / merge-pdf
    if (pair.slug === "create-zip" || pair.slug === "merge-pdf") {
      return handleConvertMultiple([file], toFormat, onProgress);
    }

    // 9. PDF to Images (pdf-to-jpg, pdf-to-png, pdf-to-webp)
    if (
      ext === "pdf" &&
      (toFormat.toLowerCase() === "jpg" ||
        toFormat.toLowerCase() === "jpeg" ||
        toFormat.toLowerCase() === "png" ||
        toFormat.toLowerCase() === "webp")
    ) {
      const format =
        toFormat.toLowerCase() === "jpg"
          ? "jpeg"
          : (toFormat.toLowerCase() as "png" | "jpeg" | "webp");
      const outExt = format === "jpeg" ? "jpg" : format;
      const pages = await pdfToImages(file, { format, scale: 2.0, quality: 1.0 }, onProgress);
      if (pages.length === 1) {
        return {
          url: pages[0].dataUrl,
          newSize: pages[0].blob.size,
          downloadName: `${cleanBase}-page-1.${outExt}`,
        };
      }
      const zipBlob = await createImagesZip(pages, file.name, format);
      return {
        url: URL.createObjectURL(zipBlob),
        newSize: zipBlob.size,
        downloadName: `${cleanBase}-pages.zip`,
      };
    }

    // 10. DOCX Output
    if (toFormat.toLowerCase() === "docx" && isPpt) {
      const docxBlob = await presentationToDocx(file, onProgress);
      return {
        url: URL.createObjectURL(docxBlob),
        newSize: docxBlob.size,
        downloadName: `${cleanBase}.docx`,
      };
    }

    // 11. PDF Output (Presentations, Word docs, Images)
    if (toFormat.toLowerCase() === "pdf") {
      if (isPpt) {
        const pdfBlob = await presentationToPdf(file, {}, onProgress);
        return {
          url: URL.createObjectURL(pdfBlob),
          newSize: pdfBlob.size,
          downloadName: `${cleanBase}.pdf`,
        };
      }
      if (isDocx) {
        const pdfBlob = await docxToPdf(file, onProgress);
        return {
          url: URL.createObjectURL(pdfBlob),
          newSize: pdfBlob.size,
          downloadName: `${cleanBase}.pdf`,
        };
      }
      const pdfBlob = await imagesToPdf([file], { pageSize: "original" }, onProgress);
      return {
        url: URL.createObjectURL(pdfBlob),
        newSize: pdfBlob.size,
        downloadName: `${cleanBase}.pdf`,
      };
    }

    // 12. Video to GIF (Dual-Engine: FFmpeg WASM + Universal Canvas Fallback)
    if (
      toFormat.toLowerCase() === "gif" &&
      (pair.category === "video" ||
        pair.slug === "video-to-gif" ||
        pair.fromFormat.toLowerCase() === "video")
    ) {
      const res = await convertVideoToGif(
        file,
        {
          preset: gifPreset,
          maxDuration: gifDuration,
          loop: gifLoop,
        },
        onProgress
      );
      return {
        url: res.url,
        newSize: res.newSize,
        downloadName: `${cleanBase}.gif`,
      };
    }

    // 13. Video or Audio Conversion via FFmpeg WASM (unless extracting still image from GIF)
    const isStillImageTarget =
      targetFmt === "png" ||
      targetFmt === "jpg" ||
      targetFmt === "jpeg" ||
      targetFmt === "webp" ||
      targetFmt === "bmp";
    if ((pair.category === "video" || pair.category === "audio") && !(ext === "gif" && isStillImageTarget)) {
      const ffmpeg = await loadFfmpeg();
      const url = await convertFile(ffmpeg, file, toFormat, onProgress, {
        preset: "original",
        audioBitrate: "320k",
      });
      return {
        url,
        downloadName: `${cleanBase}.${targetFmt}`,
      };
    }

    // 14. Image Conversion (JPG, PNG, WebP, HEIC, AVIF, SVG, BMP, GIF)
    const res = await convertImage(
      file,
      {
        toFormat,
        quality: 1.0,
        maintainAspectRatio: true,
      },
      onProgress
    );

    return {
      url: res.url,
      newSize: res.newSize,
      downloadName: `${cleanBase}.${toFormat.toLowerCase()}`,
    };
  };

  const relatedPairs = getRelatedPseoPairs(pair.slug, 6);
  const isVideoToGif = pair.slug === "video-to-gif" || pair.defaultTarget === "gif";
  const isSplitPdf = pair.slug === "split-pdf";
  const isProtectPdf = pair.slug === "protect-pdf";
  const isUnlockPdf = pair.slug === "unlock-pdf";

  let customOptionsNode: React.ReactNode = undefined;

  if (isVideoToGif) {
    customOptionsNode = (
      <div className="space-y-4 p-4 rounded-2xl bg-muted/40 border border-border text-xs">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold text-foreground">
              Resolution &amp; Speed Preset:
            </label>
            <span className="text-[10px] text-muted-foreground font-mono">
              {gifPreset === "original"
                ? "Up to 1280px • 15 FPS • Full Fidelity"
                : gifPreset === "high"
                ? "640px • 15 FPS • Sharp"
                : gifPreset === "small"
                ? "360px • 10 FPS • Discord / Slack"
                : "480px • 12 FPS • Balanced"}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "original", label: "Original", desc: "Max fidelity" },
              { id: "high", label: "High (640p)", desc: "Pristine detail" },
              { id: "balanced", label: "Balanced (480p)", desc: "Medium size" },
              { id: "small", label: "Small (360p)", desc: "Under 5MB" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setGifPreset(p.id as any)}
                className={`py-2 px-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                  gifPreset === p.id
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background border-border text-foreground hover:bg-muted"
                }`}
              >
                <div className="font-bold text-[11px]">{p.label}</div>
                <div
                  className={`text-[10px] ${
                    gifPreset === p.id
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground"
                  }`}
                >
                  {p.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/50">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-foreground">
              Maximum Duration:
            </label>
            <div className="flex items-center gap-1.5">
              {[5, 10, 15, 20].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setGifDuration(sec)}
                  className={`flex-1 py-1.5 rounded-lg text-center font-bold text-[11px] border transition-colors cursor-pointer ${
                    gifDuration === sec
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border text-foreground hover:bg-muted"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-foreground">
              Playback Looping:
            </label>
            <button
              type="button"
              onClick={() => setGifLoop(!gifLoop)}
              className={`w-full py-1.5 px-3 rounded-lg text-center font-bold text-[11px] border transition-colors cursor-pointer ${
                gifLoop
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-muted border-border text-muted-foreground"
              }`}
            >
              {gifLoop ? "Infinite Loop (Autoplay)" : "Play Once"}
            </button>
          </div>
        </div>
      </div>
    );
  } else if (isSplitPdf) {
    customOptionsNode = (
      <div className="space-y-3 p-4 rounded-2xl bg-muted/40 border border-border text-xs">
        <label className="block text-[11px] font-bold text-foreground">
          Split Mode:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSplitMode("all")}
            className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
              splitMode === "all"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border text-foreground hover:bg-muted"
            }`}
          >
            <div className="font-bold">Split Every Page (ZIP)</div>
            <div
              className={`text-[10px] mt-0.5 ${
                splitMode === "all" ? "text-primary-foreground/80" : "text-muted-foreground"
              }`}
            >
              Saves each page as an individual PDF inside a ZIP
            </div>
          </button>
          <button
            type="button"
            onClick={() => setSplitMode("range")}
            className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
              splitMode === "range"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border text-foreground hover:bg-muted"
            }`}
          >
            <div className="font-bold">Extract Custom Page Range</div>
            <div
              className={`text-[10px] mt-0.5 ${
                splitMode === "range" ? "text-primary-foreground/80" : "text-muted-foreground"
              }`}
            >
              Extract specific pages into one standalone PDF
            </div>
          </button>
        </div>

        {splitMode === "range" && (
          <div className="pt-2 space-y-1">
            <label className="block text-[11px] font-semibold text-foreground">
              Pages to Extract (e.g. 1-3, 5):
            </label>
            <input
              type="text"
              value={splitRange}
              onChange={(e) => setSplitRange(e.target.value)}
              placeholder="e.g. 1-3, 5"
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-mono text-foreground focus:outline-none focus:border-primary"
            />
          </div>
        )}
      </div>
    );
  } else if (isProtectPdf || isUnlockPdf) {
    customOptionsNode = (
      <div className="space-y-3 p-4 rounded-2xl bg-muted/40 border border-border text-xs">
        <label className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
          <Key className="w-3.5 h-3.5 text-primary" />
          {isProtectPdf
            ? "Set Encryption Password (Required)"
            : "Enter Current PDF Password (if locked)"}
        </label>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            value={pdfPassword}
            onChange={(e) => setPdfPassword(e.target.value)}
            placeholder={
              isProtectPdf
                ? "Enter strong password to lock PDF"
                : "Enter password to unlock PDF"
            }
            className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-background border border-border text-xs text-foreground focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {isProtectPdf && (
          <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowPrint}
                onChange={(e) => setAllowPrint(e.target.checked)}
                className="accent-primary"
              />
              Allow Printing
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowCopy}
                onChange={(e) => setAllowCopy(e.target.checked)}
                className="accent-primary"
              />
              Allow Copying Text
            </label>
          </div>
        )}
      </div>
    );
  }

  const actionButtonLabel =
    pair.slug === "merge-pdf"
      ? "Merge PDF Files"
      : pair.slug === "split-pdf"
      ? splitMode === "all"
        ? "Split All Pages (ZIP)"
        : "Extract Selected Pages"
      : pair.slug === "protect-pdf"
      ? "Encrypt & Protect PDF"
      : pair.slug === "unlock-pdf"
      ? "Unlock & Remove Password"
      : pair.slug === "compress-pdf"
      ? "Compress PDF Now"
      : pair.slug === "create-zip"
      ? "Create ZIP Archive"
      : pair.slug === "extract-zip"
      ? "Extract ZIP Files"
      : undefined;

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 space-y-12">
      {/* ── 1. Breadcrumbs ── */}
      <Breadcrumbs
        items={[
          { label: "Convert", href: "/convert" },
          { label: `${pair.fromFormat} to ${pair.toFormat}` },
        ]}
      />

      {/* ── 2. Hero Header ── */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-1">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span>
            {pair.fromFormat} &rarr; {pair.toFormat} Dedicated Engine
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-foreground tracking-tight">
          {pair.h1}
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          {pair.subtitle}
        </p>

        {/* Accurate Trust Badges */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-card border border-border text-[11px] font-semibold text-foreground shadow-xs">
            <Lock className="w-3 h-3 text-emerald-500" />
            100% Client-Side Private
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-card border border-border text-[11px] font-semibold text-foreground shadow-xs">
            <ShieldCheck className="w-3 h-3 text-sky-500" />
            Zero Server Uploads
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-card border border-border text-[11px] font-semibold text-foreground shadow-xs">
            <Zap className="w-3 h-3 text-amber-500" />
            Local Device Memory Processing
          </span>
        </div>
      </div>

      {/* ── 3. Embedded Converter (Above the fold) ── */}
      <section aria-label="Converter Widget" className="min-h-[380px]">
        <ConverterTemplate
          title={`${pair.fromFormat} to ${pair.toFormat} Converter`}
          description={`Convert ${pair.fromFormat} files directly into ${pair.toFormat} format.`}
          breadcrumbs={[]}
          hideHeader
          accept={pair.accept}
          recommendedFormats={pair.recommendedFormats}
          moreFormats={pair.moreFormats}
          defaultTarget={pair.defaultTarget}
          category={pair.category === "data" || pair.category === "pdf" ? "document" : pair.category}
          allowMultiple={isMultiFileTool}
          defaultShowAdvanced={isSplitPdf || isProtectPdf || isUnlockPdf || isVideoToGif}
          actionLabel={actionButtonLabel}
          advancedOptionsNode={customOptionsNode}
          onConvert={handleConvert}
          onConvertMultiple={isMultiFileTool ? handleConvertMultiple : undefined}
        />
      </section>

      {/* ── 4. Key Benefits Cards ── */}
      <section className="space-y-4" aria-label="Why Use SwitchRX">
        <div className="text-center space-y-1">
          <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            Why Convert {pair.fromFormat} to {pair.toFormat} with SwitchRX?
          </h2>
          <p className="text-xs text-muted-foreground">
            Engineered from the ground up for maximum privacy, speed, and reliability.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pair.benefits.map((b, idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-card border border-border shadow-xs hover:border-primary/40 transition-all space-y-2"
            >
              <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-xs">
                0{idx + 1}
              </div>
              <h3 className="text-sm font-bold text-foreground">{b.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── 5. Step-by-Step How-To Guide ── */}
      <section className="space-y-4" aria-label="How to Convert">
        <div className="text-center space-y-1">
          <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            How to Convert {pair.fromFormat} to {pair.toFormat} in 3 Easy Steps
          </h2>
          <p className="text-xs text-muted-foreground">
            No software installation or account registration needed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pair.howTo.map((step, idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-card border border-border shadow-xs flex flex-col justify-between space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  Step {idx + 1}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">{step.name}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{step.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 6. In-Depth Editorial Guide & Comparison Table ── */}
      <section className="space-y-6 pt-4 border-t border-border/80" aria-label="Format Technical Overview">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
            <Layers className="w-3.5 h-3.5" />
            <span>Format Technical Guide</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            Understanding {pair.fromFormat} vs {pair.toFormat}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-card border border-border space-y-2">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              About {pair.fromFormat}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {pair.editorial.aboutFrom}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-card border border-border space-y-2">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500" />
              About {pair.toFormat}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {pair.editorial.aboutTo}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border space-y-2">
          <h3 className="text-sm font-bold text-foreground">
            When to Use {pair.fromFormat} vs {pair.toFormat}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {pair.editorial.whenToUse}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border space-y-2">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-emerald-500" />
            Quality &amp; Fidelity Retention Notes
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {pair.editorial.qualityNotes}
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted/50 border-b border-border text-[11px] font-bold text-foreground uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Feature / Specification</th>
                <th className="py-3 px-4">{pair.fromFormat}</th>
                <th className="py-3 px-4">{pair.toFormat}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {pair.editorial.comparisonTable.map((row, idx) => (
                <tr key={idx} className="hover:bg-muted/30 transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">{row.feature}</td>
                  <td className="py-3 px-4 text-muted-foreground">{row.fromVal}</td>
                  <td className="py-3 px-4 text-primary font-medium">{row.toVal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── 7. Rich FAQ Accordion ── */}
      <section className="space-y-4 max-w-3xl mx-auto" aria-label="Frequently Asked Questions">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Got Questions?</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {pair.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full p-4 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-primary" : ""
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-4 pb-4 pt-1 text-xs text-muted-foreground border-t border-border/40 leading-relaxed">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 8. Related Popular Converters Grid ── */}
      <section className="space-y-4 pt-4 border-t border-border/80" aria-label="Related Conversions">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-foreground">
            Related Conversions
          </h2>
          <Link
            href="/convert"
            className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
          >
            <span>All Converters</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {relatedPairs.map((op) => (
            <Link
              key={op.slug}
              href={`/convert/${op.slug}`}
              className="p-3.5 rounded-2xl bg-card border border-border hover:border-primary/50 hover:bg-muted/30 transition-all text-center group block shadow-xs"
            >
              <span className="text-xs font-bold text-foreground block group-hover:text-primary transition-colors">
                {op.fromFormat} &rarr; {op.toFormat}
              </span>
              <span className="text-[10px] text-muted-foreground block mt-0.5">Free Online</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

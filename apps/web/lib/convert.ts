import type { JobOptions } from "@/lib/converters/pdf-actions";
import { ToolError } from "@/lib/tool-errors";

/**
 * Every conversion on the site goes through this file.
 * Engines are imported inside each branch, so a page only downloads what its job needs.
 */

export interface ToolOutput {
  blob: Blob;
  name: string;
  /** The separate files behind this result, such as PDF pages or the contents of a ZIP. */
  files?: { name: string; blob: Blob }[];
  /** True when there is nothing to download as a whole, only the separate files. */
  filesOnly?: boolean;
}

export type VideoPreset = "original" | "high" | "balanced" | "small" | "mobile";

export interface ConvertOptions {
  /** Pixels. The picture always keeps its shape. */
  image: { width?: number; height?: number };
  gif: { preset: "original" | "high" | "balanced" | "small"; maxDuration: number; loop: boolean };
  videoPreset: VideoPreset;
  audio: { bitrate: string; sampleRate: string };
  /** PDF pages to pictures. `range` null means every page; `scale` 1 is 72 DPI. */
  pages: { range: string | null; scale: number };
  /** Pictures to PDF. */
  sheet: { size?: "original" | "a4"; orientation: "auto" | "portrait" | "landscape" };
}

export interface ActionOptions {
  /** null splits every page into its own PDF; a string such as "1-3, 5" extracts those pages. */
  splitRange: string | null;
  password: string;
  allowPrint: boolean;
  allowCopy: boolean;
  compress: { mode: "keep-text" | "smallest"; quality: number };
}

export const DEFAULT_CONVERT_OPTIONS: ConvertOptions = {
  image: {},
  gif: { preset: "original", maxDuration: 15, loop: true },
  videoPreset: "original",
  audio: { bitrate: "320k", sampleRate: "" },
  pages: { range: null, scale: 2 },
  sheet: { orientation: "auto" },
};

export const DEFAULT_ACTION_OPTIONS: ActionOptions = {
  splitRange: null,
  password: "",
  allowPrint: true,
  allowCopy: true,
  compress: { mode: "keep-text", quality: 0.7 },
};

const SLIDES = new Set(["pptx", "ppt", "ppsx", "pps", "potx"]);
const DATA = new Set(["json", "csv", "xml"]);
const TEXT = new Set(["html", "htm", "txt", "md"]);
const STILL_IMAGE = new Set(["png", "jpg", "jpeg", "webp", "bmp", "ico"]);
const VIDEO_TARGET = new Set(["mp4", "webm", "mov", "mkv"]);
const AUDIO_TARGET = new Set(["mp3", "wav", "aac", "ogg", "flac", "m4a"]);

const extensionOf = (file: File) => file.name.split(".").pop()?.toLowerCase() ?? "";
const baseNameOf = (file: File) => file.name.replace(/\.[^/.]+$/, "") || "document";
/** Name given to pasted text that has no title, so the title isn't printed on the page. */
export const UNTITLED = "pasted-text";
const textBlob = (text: string, mime: string) => new Blob([text], { type: `${mime};charset=utf-8` });
const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cancelled = () => new ToolError("cancelled", "Cancelled.");

/** Engines without their own cancel support stop at their next progress update. */
function progressFor({ onProgress, signal }: JobOptions) {
  return (value: number) => {
    if (signal?.aborted) throw cancelled();
    onProgress?.(value);
  };
}

// ── Format conversions ──────────────────────────────────────────────────────

/** Converts by file type. Several images can go into one PDF; everything else uses the first file. */
export async function convertFiles(
  files: File[],
  toFormat: string,
  options: ConvertOptions = DEFAULT_CONVERT_OPTIONS,
  job: JobOptions = {}
): Promise<ToolOutput> {
  const file = files[0];
  if (!file) throw new ToolError("invalid-input", "Add a file first.");

  const progress = progressFor(job);
  const ext = extensionOf(file);
  const target = toFormat.toLowerCase();
  const base = baseNameOf(file);
  const output = (blob: Blob, extension = target): ToolOutput => ({ blob, name: `${base}.${extension}` });

  if (DATA.has(ext)) return output(await convertData(file, ext, target));

  if (ext === "docx") {
    const word = await import("@/lib/converters/presentation-converter");
    if (target === "pdf") return output(await word.docxToPdf(file, progress));
    if (target === "html") return output(textBlob(await word.docxToHtml(file), "text/html"));
    if (target === "txt") return output(textBlob(await word.docxToText(file), "text/plain"));
  }

  if (SLIDES.has(ext)) {
    const slides = await import("@/lib/converters/presentation-converter");
    if (target === "pdf") return output(await slides.presentationToPdf(file, {}, progress));
    if (target === "docx") return output(await slides.presentationToDocx(file, progress));
    if (target === "html") return output(textBlob(await slides.presentationToHtml(file), "text/html"));
    if (target === "txt") return output(textBlob(await slides.presentationToText(file), "text/plain"));
  }

  if (TEXT.has(ext)) {
    const content = await file.text();
    const isHtml = ext === "html" || ext === "htm";
    const { extractCleanTextFromHtml, htmlToPdf } = await import("@/lib/converters/unicode-pdf-renderer");
    if (isHtml && target === "pdf") return output(await htmlToPdf(content, progress));
    if (isHtml && target === "html") return output(file);
    const title = base === UNTITLED ? "" : base;
    return output(await textTo(isHtml ? extractCleanTextFromHtml(content) || content : content, target, title));
  }

  if (ext === "pdf") {
    if (STILL_IMAGE.has(target)) return pdfToPictures(file, target, options, progress);
    const { extractTextFromPdf } = await import("@/lib/converters/pdf-tools");
    const text = await extractTextFromPdf(file, (p) => progress(p * 0.9));
    if (!text.trim()) {
      throw new ToolError("unsupported", "This PDF has no text to copy out. It is probably a scan, where each page is a picture.");
    }
    return output(await textTo(text, target, base));
  }

  const isMediaTarget = VIDEO_TARGET.has(target) || AUDIO_TARGET.has(target);
  const isVideo = file.type.startsWith("video/") || /^(mp4|m4v|webm|mov|mkv|avi|flv|wmv|3gp|mpe?g)$/.test(ext);

  if (isVideo && target === "gif") {
    const { convertVideoToGif } = await import("@/lib/converters/video-gif-converter");
    const gif = await stopFfmpegOnAbort(job.signal, () => convertVideoToGif(file, options.gif, progress));
    URL.revokeObjectURL(gif.url);
    return output(gif.blob);
  }

  if (isMediaTarget) return output(await convertMedia(file, target, options, progress, job.signal));

  if (target === "pdf") {
    const { imagesToPdf } = await import("@/lib/converters/pdf-tools");
    const many = files.length > 1;
    const blob = await imagesToPdf(files, { pageSize: options.sheet.size ?? (many ? "a4" : "original"), orientation: options.sheet.orientation }, progress);
    return { blob, name: many ? "switchr-images.pdf" : `${base}.pdf` };
  }

  const { convertImage } = await import("@/lib/converters/image-converter");
  const image = await convertImage(
    file,
    { toFormat: target, quality: 1, maintainAspectRatio: true, ...options.image },
    progress
  );
  URL.revokeObjectURL(image.url);
  return output(image.blob);
}

async function convertMedia(
  file: File,
  target: string,
  options: ConvertOptions,
  progress: (p: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const { loadFfmpeg, convertFile } = await import("@/lib/ffmpeg");
  return stopFfmpegOnAbort(signal, async () => {
    const ffmpeg = await loadFfmpeg().catch(() => {
      throw new ToolError("engine-load", "Check your internet connection and try again. Your file is still here.");
    });
    try {
      return await convertFile(ffmpeg, file, target, progress, {
        preset: options.videoPreset,
        audioBitrate: options.audio.bitrate,
        sampleRate: options.audio.sampleRate,
      });
    } catch (err) {
      if (!(err instanceof Error) || !err.message.includes("exited with code")) throw err;
      throw new ToolError(
        "unsupported",
        AUDIO_TARGET.has(target)
          ? "The file may have no sound, be damaged, or use an unusual format. Check that it plays on your device."
          : "The file may be damaged or use an unusual format. Check that it plays on your device, or try another copy."
      );
    }
  });
}

/** FFmpeg can't be interrupted from inside, so cancelling shuts it down; it loads again next time. */
async function stopFfmpegOnAbort<T>(signal: AbortSignal | undefined, run: () => Promise<T>): Promise<T> {
  if (!signal) return run();
  if (signal.aborted) throw cancelled();

  let onAbort = () => {};
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => {
      void import("@/lib/ffmpeg").then(({ resetFfmpeg }) => resetFfmpeg());
      reject(cancelled());
    };
    signal.addEventListener("abort", onAbort);
  });
  try {
    return await Promise.race([run(), aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

async function pdfToPictures(
  file: File,
  target: string,
  options: ConvertOptions,
  progress: (p: number) => void
): Promise<ToolOutput> {
  const { pdfToImages, createImagesZip } = await import("@/lib/converters/pdf-tools");
  const format = target === "jpg" ? "jpeg" : (target as "jpeg" | "png" | "webp");
  const extension = format === "jpeg" ? "jpg" : format;
  const base = baseNameOf(file);

  const { range, scale } = options.pages;
  let pageNumbers: number[] | undefined;
  if (range !== null) {
    const { parsePageRange } = await import("@/lib/converters/pdf-actions");
    pageNumbers = parsePageRange(range, 10_000).map((index) => index + 1);
    if (pageNumbers.length === 0) throw new ToolError("invalid-input", "Type page numbers like 1-3, 5.");
  }

  const pages = await pdfToImages(file, { format, scale, quality: 1, pageNumbers }, progress);
  if (pages.length === 0) {
    throw new ToolError("invalid-input", "Those pages aren't in this PDF. Check the page numbers and try again.");
  }
  const files = pages.map((page) => ({ name: `${base}-page-${page.pageNumber}.${extension}`, blob: page.blob }));
  if (files.length === 1) return files[0];
  return { blob: await createImagesZip(pages, base, format), name: `${base}-pages.zip`, files };
}

async function textTo(text: string, target: string, title: string): Promise<Blob> {
  if (target === "pdf") {
    const { textToPdf } = await import("@/lib/converters/pdf-tools");
    return textToPdf(text, title);
  }
  if (target === "docx") {
    const { Document, Packer, Paragraph, TextRun } = await import("docx");
    const children = text
      .split(/\r?\n/)
      .map((line) => new Paragraph({ children: [new TextRun({ text: line, size: 22 })] }));
    return Packer.toBlob(new Document({ sections: [{ properties: {}, children }] }));
  }
  if (target === "html") {
    return textBlob(
      `<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>${escapeHtml(title || "Text")}</title></head><body style="font-family:system-ui,sans-serif;max-width:800px;margin:40px auto;line-height:1.65;padding:0 20px;"><pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtml(text)}</pre></body></html>`,
      "text/html"
    );
  }
  return textBlob(text, "text/plain");
}

async function convertData(file: File, source: string, target: string): Promise<Blob> {
  const { jsonToCsv, csvToJson, jsonToXml, xmlToJson, jsonToTsv, jsonToSql, jsonToHtmlTable } = await import("@/lib/converters/data-converter");
  // Files saved on Windows often start with a byte order mark, which JSON.parse rejects.
  const raw = (await file.text()).replace(/^\uFEFF/, "");
  if (source === "json") {
    try {
      JSON.parse(raw);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "";
      throw new ToolError("bad-data", `This isn't valid JSON. Look for a missing quote, bracket or comma. ${detail}`);
    }
  }

  /** XML usually wraps its rows: <records><record/>…</records> becomes the list of records. */
  const rows = (): unknown => {
    if (source === "csv") return csvToJson(raw);
    if (source === "json") return JSON.parse(raw);
    const parsed = xmlToJson(raw);
    const root = parsed && typeof parsed === "object" ? Object.values(parsed)[0] : parsed;
    const isWrapper =
      root && typeof root === "object" && !Array.isArray(root) && Object.keys(root).length === 1;
    return isWrapper ? Object.values(root)[0] : root;
  };

  if (target === source) return file;
  if (target === "csv") return textBlob(jsonToCsv(source === "json" ? raw : JSON.stringify(rows())), "text/csv");
  if (target === "json") {
    const value = source === "csv" ? csvToJson(raw) : xmlToJson(raw);
    return textBlob(JSON.stringify(value, null, 2), "application/json");
  }
  if (target === "xml") {
    return textBlob(source === "json" ? jsonToXml(raw) : jsonToXml(JSON.stringify(rows()), "records"), "application/xml");
  }
  const asList = () => {
    const value = rows();
    return JSON.stringify(Array.isArray(value) ? value : [value]);
  };
  if (target === "tsv") return textBlob(jsonToTsv(asList()), "text/tab-separated-values");
  if (target === "sql") return textBlob(jsonToSql(asList()), "application/sql");
  if (target === "html") return textBlob(jsonToHtmlTable(asList()), "text/html");
  return textBlob(raw, "text/plain");
}

// ── Compress images ─────────────────────────────────────────────────────────

/** `quality` is 0–1. Returns the original when nothing could be saved. */
export async function compressImage(file: File, quality: number, job: JobOptions = {}): Promise<ToolOutput> {
  const ext = extensionOf(file);
  if (ext === "gif") {
    throw new ToolError("wrong-type", "Shrinking a GIF here would stop it moving. GIF to MP4 usually makes it much smaller.");
  }
  const keepsFormat = ext === "jpg" || ext === "jpeg" || ext === "webp";
  const target = keepsFormat ? ext : "webp";
  const progress = progressFor(job);
  const { convertImage } = await import("@/lib/converters/image-converter");

  const encode = async (q: number) => {
    const image = await convertImage(file, { toFormat: target, quality: q }, progress);
    URL.revokeObjectURL(image.url);
    return image.blob;
  };
  let blob = await encode(quality);
  if (blob.size >= file.size && quality > 0.35) blob = await encode(Math.max(0.28, quality - 0.18));
  if (blob.size >= file.size) return { blob: file, name: file.name };
  return { blob, name: `${baseNameOf(file)}-compressed.${target}` };
}

// ── /convert/<slug> pages ───────────────────────────────────────────────────

export async function runPair(
  slug: string,
  files: File[],
  toFormat: string,
  options: ConvertOptions & ActionOptions,
  job: JobOptions = {}
): Promise<ToolOutput> {
  const file = files[0];
  if (!file) throw new ToolError("invalid-input", "Add a file first.");
  const base = baseNameOf(file);
  const progress = progressFor(job);

  switch (slug) {
    case "merge-pdf": {
      if (files.length < 2) throw new ToolError("invalid-input", "Add at least two PDFs to merge.");
      const { mergePdfs } = await import("@/lib/converters/pdf-actions");
      return { blob: await mergePdfs(files, job), name: "switchr-merged.pdf" };
    }
    case "split-pdf": {
      const { splitPdf } = await import("@/lib/converters/pdf-actions");
      const { blob, kind } = await splitPdf(file, options.splitRange, job);
      return { blob, name: `${base}-pages.${kind}` };
    }
    case "protect-pdf": {
      const { protectPdf } = await import("@/lib/converters/pdf-actions");
      const { password, allowPrint, allowCopy } = options;
      return { blob: await protectPdf(file, { password, allowPrint, allowCopy }, job), name: `${base}-protected.pdf` };
    }
    case "unlock-pdf": {
      const { unlockPdf } = await import("@/lib/converters/pdf-actions");
      return { blob: await unlockPdf(file, options.password, job), name: `${base}-unlocked.pdf` };
    }
    case "compress-pdf": {
      const name = `${base}-compressed.pdf`;
      if (options.compress.mode === "keep-text") {
        const { compressPdfKeepText } = await import("@/lib/converters/pdf-actions");
        return { blob: await compressPdfKeepText(file, job), name };
      }
      const { compressPdf } = await import("@/lib/converters/pdf-tools");
      const blob = await compressPdf(file, options.compress.quality, progress);
      return { blob: blob.size < file.size ? blob : file, name };
    }
    case "create-zip": {
      const { createZip } = await import("@/lib/converters/archive-tools");
      const blob = await createZip(
        files.map((f) => ({ name: f.name, file: f })),
        (percent) => progress(percent / 100),
        { compress: true }
      );
      return { blob, name: "switchr-files.zip" };
    }
    case "extract-zip": {
      const { extractZip } = await import("@/lib/converters/archive-tools");
      const entries = await extractZip(file, (percent) => progress(percent / 100));
      if (entries.length === 0) {
        throw new ToolError("invalid-input", "This ZIP is empty, so there is nothing to extract.");
      }
      const extracted = entries.map(({ name, blob }) => ({ name, blob }));
      return { blob: file, name: file.name, files: extracted, filesOnly: true };
    }
    default:
      return convertFiles(files, toFormat, options, job);
  }
}

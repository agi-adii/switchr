import type { FileKind } from "@/components/file-icon";
import { toolsById, type CatalogTool } from "@/lib/tools-catalog";

export const extensionOf = (name: string): string =>
  name.includes(".") ? (name.split(".").pop() ?? "").toLowerCase() : "";

const KINDS: Record<FileKind, string> = {
  pdf: "pdf",
  image: "jpg jpeg png webp avif heic heif svg gif bmp ico",
  video: "mp4 m4v mov webm mkv avi",
  audio: "mp3 wav flac aac ogg oga opus m4a",
  document: "docx pptx ppt ppsx potx html htm txt md",
  data: "json csv xml zip tsv sql",
};

const KIND_OF = new Map<string, FileKind>(
  (Object.keys(KINDS) as FileKind[]).flatMap((kind) =>
    KINDS[kind].split(" ").map((ext): [string, FileKind] => [ext, kind])
  )
);

export const kindOfFile = (name: string): FileKind | undefined => KIND_OF.get(extensionOf(name));

/** Same rules as the browser's file picker: extensions, MIME types and wildcards. */
export function matchesAccept(file: File, accept: string): boolean {
  const ext = `.${extensionOf(file.name)}`;
  const mime = file.type.toLowerCase();
  return accept.split(",").some((entry) => {
    const rule = entry.trim().toLowerCase();
    if (rule === "*/*") return true;
    if (rule.startsWith(".")) return rule === ext;
    if (rule.endsWith("/*")) return mime.startsWith(rule.slice(0, -1));
    return mime !== "" && rule === mime;
  });
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? Math.round(value) : Number(value.toFixed(1))} ${units[unit]}`;
}

// ── Suggestions ─────────────────────────────────────────────────────────────

const PHOTO = ["smart-compressor", "image-resizer", "crop-rotate-image", "ai-photo-enhancer"];

const SUGGESTIONS: Record<string, string[]> = {
  pdf: ["compress-pdf", "split-pdf", "protect-pdf", "merge-pdf", "pdf-to-jpg", "unlock-pdf"],
  jpg: ["jpg-to-pdf", ...PHOTO, "jpg-to-webp", "jpg-to-png"],
  png: ["png-to-jpg", "png-to-pdf", ...PHOTO, "image-to-webp"],
  webp: ["webp-to-jpg", "webp-to-png", "webp-to-pdf", ...PHOTO],
  heic: ["heic-to-jpg", "heic-to-pdf", "heic-to-png", "crop-rotate-image", "ai-photo-enhancer"],
  avif: ["avif-to-jpg", "avif-to-png", "avif-to-webp"],
  svg: ["svg-to-png", "svg-to-pdf", "svg-to-jpg", "svg-to-webp"],
  bmp: ["bmp-to-jpg", "bmp-to-png", "bmp-to-webp"],
  gif: ["gif-to-mp4", "gif-to-png", "gif-to-jpg"],
  mp4: ["mp4-to-mp3", "video-to-gif", "mp4-to-webm", "mp4-to-mov"],
  mov: ["mov-to-mp4", "mov-to-mp3", "mov-to-gif", "mov-to-webm"],
  webm: ["webm-to-mp4", "video-to-gif", "video-converter"],
  mkv: ["mkv-to-mp4", "mkv-to-mp3", "mkv-to-gif", "mkv-to-webm"],
  avi: ["avi-to-mp4", "avi-to-mp3", "avi-to-gif", "avi-to-webm"],
  mp3: ["mp3-to-wav", "mp3-to-aac", "mp3-to-ogg"],
  wav: ["wav-to-mp3", "wav-to-aac", "audio-converter"],
  flac: ["flac-to-mp3", "flac-to-wav", "audio-converter"],
  m4a: ["m4a-to-mp3", "audio-converter"],
  aac: ["aac-to-mp3", "audio-converter"],
  ogg: ["ogg-to-mp3", "audio-converter"],
  docx: ["word-to-pdf", "docx-to-txt", "document-converter"],
  pptx: ["ppt-to-pdf", "pptx-to-docx", "pptx-to-txt", "pptx-to-html"],
  ppt: ["legacy-ppt-to-pdf", "legacy-ppt-to-docx", "ppt-to-txt"],
  html: ["html-to-pdf", "html-to-txt"],
  txt: ["text-to-pdf", "txt-to-html", "document-converter"],
  json: ["json-to-csv", "json-to-xml", "data-studio"],
  csv: ["csv-to-json", "data-studio"],
  xml: ["xml-to-json", "data-studio"],
  zip: ["extract-zip"],
};

const ALIASES: Record<string, string> = {
  jpeg: "jpg",
  heif: "heic",
  m4v: "mp4",
  oga: "ogg",
  opus: "ogg",
  ppsx: "pptx",
  potx: "pptx",
  htm: "html",
  md: "txt",
};

/** Tools that fit these files, most useful first. Any mix of files can at least go into a ZIP. */
export function suggestTools(names: string[]): CatalogTool[] {
  const types = new Set(names.map((name) => ALIASES[extensionOf(name)] ?? extensionOf(name)));
  if (types.size === 0) return [];
  if (types.size > 1) {
    const kinds = new Set(names.map(kindOfFile));
    if (kinds.size === 1) {
      const [kind] = kinds;
      if (kind === "image") return toolsById(["image-to-pdf", "smart-compressor", "image-converter", "create-zip"]);
      if (kind === "video") return toolsById(["video-converter", "create-zip"]);
      if (kind === "audio") return toolsById(["audio-converter", "create-zip"]);
      if (kind === "document") return toolsById(["document-converter", "create-zip"]);
    }
    return toolsById(["create-zip"]);
  }
  const [type] = types;
  const ids = SUGGESTIONS[type] ?? [];
  if (type === "zip") return toolsById(ids);
  if (type === "pdf" && names.length > 1) return toolsById(["merge-pdf", "compress-pdf", "protect-pdf", "create-zip"]);
  return toolsById([...ids, "create-zip"]);
}

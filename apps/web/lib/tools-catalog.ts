import {
  Archive,
  Code2,
  Columns2,
  Crop,
  FileCode,
  FileImage,
  Files,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Image,
  Images,
  Lock,
  Maximize2,
  Minimize2,
  Music,
  Presentation,
  Smartphone,
  Sparkles,
  Unlock,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { FileKind } from "@/components/file-icon";

/**
 * Every tool on the site. The homepage, the All tools page, search, the header menu and
 * the tool count all read this list, so adding or removing a tool happens here only.
 */

export type ToolCategoryId = FileKind;

export interface CatalogTool {
  id: string;
  title: string;
  /** One short line. Keep it under 60 characters so it fits on a card. */
  desc: string;
  /** The first category is the main one; the rest are where people also look. */
  categories: [ToolCategoryId, ...ToolCategoryId[]];
  icon: LucideIcon;
  href: string;
}

export const TOOL_CATEGORIES: { id: ToolCategoryId; label: string; icon: LucideIcon; desc: string }[] = [
  { id: "pdf", label: "PDF", icon: FileText, desc: "Merge, split, shrink, lock and convert PDFs" },
  { id: "image", label: "Image", icon: Image, desc: "Convert, compress, resize and sharpen photos" },
  { id: "video", label: "Video", icon: Video, desc: "Change video formats and make GIFs" },
  { id: "audio", label: "Audio", icon: Music, desc: "Convert music and save sound from videos" },
  { id: "document", label: "Documents", icon: Files, desc: "Convert Word, PowerPoint, web and text files" },
  { id: "data", label: "Data & ZIP", icon: Archive, desc: "Convert JSON, CSV and XML, or pack and open ZIPs" },
];

type Row = [
  id: string,
  title: string,
  desc: string,
  icon: LucideIcon,
  href: string,
  alsoIn?: ToolCategoryId[],
];

const group = (category: ToolCategoryId, rows: Row[]): CatalogTool[] =>
  rows.map(([id, title, desc, icon, href, alsoIn = []]) => ({
    id,
    title,
    desc,
    icon,
    href,
    categories: [category, ...alsoIn],
  }));

export const TOOLS_CATALOG: CatalogTool[] = [
  ...group("pdf", [
    ["merge-pdf", "Merge PDF", "Combine several PDFs into one", Files, "/convert/merge-pdf"],
    ["split-pdf", "Split PDF", "Pull out pages or separate them all", Columns2, "/convert/split-pdf"],
    ["compress-pdf", "Compress PDF", "Make a PDF smaller for email and forms", Minimize2, "/convert/compress-pdf"],
    ["protect-pdf", "Protect PDF", "Add a password to a PDF", Lock, "/convert/protect-pdf"],
    ["unlock-pdf", "Unlock PDF", "Remove a password you know", Unlock, "/convert/unlock-pdf"],
    ["image-to-pdf", "Images to PDF", "Put photos of any type into one PDF", FileImage, "/pdf-tools?tab=images", ["image"]],
    ["pdf-to-image", "PDF to Images", "Choose pages, format and sharpness", Images, "/pdf-tools?tab=pdfToImage", ["image"]],
    ["pdf-to-jpg", "PDF to JPG", "Save each page as a JPG", FileImage, "/convert/pdf-to-jpg", ["image"]],
    ["pdf-to-png", "PDF to PNG", "Save each page as a sharp PNG", FileImage, "/convert/pdf-to-png", ["image"]],
    ["jpg-to-pdf", "JPG to PDF", "Put JPG photos into one PDF", FileImage, "/convert/jpg-to-pdf", ["image"]],
    ["png-to-pdf", "PNG to PDF", "Put PNG images into one PDF", FileImage, "/convert/png-to-pdf", ["image"]],
    ["webp-to-pdf", "WebP to PDF", "Put WebP images into one PDF", FileImage, "/convert/webp-to-pdf", ["image"]],
    ["heic-to-pdf", "HEIC to PDF", "Put iPhone photos into one PDF", Smartphone, "/convert/heic-to-pdf", ["image"]],
    ["svg-to-pdf", "SVG to PDF", "Save drawings and logos as a PDF", FileCode, "/convert/svg-to-pdf", ["image"]],
    ["word-to-pdf", "Word to PDF", "Save a Word file as a PDF", FileText, "/convert/docx-to-pdf", ["document"]],
    ["ppt-to-pdf", "PowerPoint to PDF", "Save PPTX slides as a PDF", Presentation, "/convert/pptx-to-pdf", ["document"]],
    ["legacy-ppt-to-pdf", "PPT to PDF", "For older .ppt presentations", Presentation, "/convert/ppt-to-pdf", ["document"]],
    ["text-to-pdf", "Text to PDF", "Paste text or add a TXT file", FileText, "/convert/text-to-pdf", ["document"]],
    ["html-to-pdf", "HTML to PDF", "Save a web page file as a PDF", Code2, "/convert/html-to-pdf", ["document"]],
  ]),

  ...group("image", [
    ["smart-compressor", "Compress Images", "Make JPG, PNG and WebP files smaller", Minimize2, "/compress"],
    ["heic-to-jpg", "HEIC to JPG", "Open iPhone photos anywhere", Smartphone, "/convert/heic-to-jpg"],
    ["ai-photo-enhancer", "AI Photo Enhancer", "Enlarge and sharpen small photos", Sparkles, "/tools/enhance"],
    ["crop-rotate-image", "Crop & Rotate", "Crop, turn or flip a photo", Crop, "/tools/crop"],
    ["image-resizer", "Resize Image", "Set the width and height in pixels", Maximize2, "/convert/images?mode=resize"],
    ["image-converter", "Image Converter", "Change between all image formats", Image, "/convert/images"],
    ["png-to-jpg", "PNG to JPG", "Make PNG files easier to share", Image, "/convert/png-to-jpg"],
    ["jpg-to-png", "JPG to PNG", "For apps that ask for PNG", Image, "/convert/jpg-to-png"],
    ["webp-to-png", "WebP to PNG", "Open web images in any app", Image, "/convert/webp-to-png"],
    ["webp-to-jpg", "WebP to JPG", "Turn web images into photos", Image, "/convert/webp-to-jpg"],
    ["image-to-webp", "PNG to WebP", "Smaller images for websites", Image, "/convert/png-to-webp"],
    ["jpg-to-webp", "JPG to WebP", "Smaller photos for websites", Image, "/convert/jpg-to-webp"],
    ["heic-to-png", "HEIC to PNG", "Save iPhone photos as PNG", Smartphone, "/convert/heic-to-png"],
    ["heic-to-webp", "HEIC to WebP", "Small web copies of iPhone photos", Smartphone, "/convert/heic-to-webp"],
    ["avif-to-png", "AVIF to PNG", "Open AVIF images in any app", Image, "/convert/avif-to-png"],
    ["avif-to-jpg", "AVIF to JPG", "Turn AVIF images into photos", Image, "/convert/avif-to-jpg"],
    ["avif-to-webp", "AVIF to WebP", "For sites that don't accept AVIF", Image, "/convert/images?from=avif&to=webp"],
    ["svg-to-png", "SVG to PNG", "Turn drawings into sharp images", FileCode, "/convert/svg-to-png"],
    ["svg-to-jpg", "SVG to JPG", "Turn drawings into JPG images", FileCode, "/convert/svg-to-jpg"],
    ["svg-to-webp", "SVG to WebP", "Turn drawings into web images", FileCode, "/convert/images?from=svg&to=webp"],
    ["bmp-to-png", "BMP to PNG", "Same picture, much smaller file", Image, "/convert/bmp-to-png"],
    ["bmp-to-jpg", "BMP to JPG", "Shrink old Windows images", Image, "/convert/bmp-to-jpg"],
    ["bmp-to-webp", "BMP to WebP", "Turn old images into web images", Image, "/convert/images?from=bmp&to=webp"],
    ["gif-to-png", "GIF to PNG", "Save the first frame as a PNG", Image, "/convert/images?from=gif&to=png"],
    ["gif-to-jpg", "GIF to JPG", "Save the first frame as a JPG", Image, "/convert/images?from=gif&to=jpg"],
    ["gif-to-webp", "GIF to WebP", "Save the first frame as WebP", Image, "/convert/images?from=gif&to=webp"],
  ]),

  ...group("video", [
    ["mov-to-mp4", "MOV to MP4", "Play iPhone videos anywhere", Video, "/convert/mov-to-mp4"],
    ["video-to-gif", "Video to GIF", "Turn a short clip into a GIF", Film, "/convert/video-to-gif", ["image"]],
    ["video-converter", "Video Converter", "Change between all video formats", Video, "/convert/video"],
    ["webm-to-mp4", "WebM to MP4", "Play web recordings anywhere", Video, "/convert/webm-to-mp4"],
    ["mkv-to-mp4", "MKV to MP4", "Play MKV videos on any device", Video, "/convert/mkv-to-mp4"],
    ["avi-to-mp4", "AVI to MP4", "Update old Windows videos", Video, "/convert/avi-to-mp4"],
    ["mp4-to-webm", "MP4 to WebM", "Videos for websites", Video, "/convert/mp4-to-webm"],
    ["gif-to-mp4", "GIF to MP4", "Usually a much smaller file", Video, "/convert/gif-to-mp4", ["image"]],
    ["mp4-to-mov", "MP4 to MOV", "For Apple video apps", Video, "/convert/video?from=mp4&to=mov"],
    ["mov-to-webm", "MOV to WebM", "Put iPhone videos on a website", Video, "/convert/video?from=mov&to=webm"],
    ["mov-to-gif", "MOV to GIF", "Turn an iPhone clip into a GIF", Film, "/convert/video?from=mov&to=gif"],
    ["mkv-to-webm", "MKV to WebM", "Put MKV videos on a website", Video, "/convert/video?from=mkv&to=webm"],
    ["mkv-to-gif", "MKV to GIF", "Turn an MKV clip into a GIF", Film, "/convert/video?from=mkv&to=gif"],
    ["avi-to-webm", "AVI to WebM", "Put old videos on a website", Video, "/convert/video?from=avi&to=webm"],
    ["avi-to-gif", "AVI to GIF", "Turn an AVI clip into a GIF", Film, "/convert/video?from=avi&to=gif"],
  ]),

  ...group("audio", [
    ["mp4-to-mp3", "MP4 to MP3", "Save the sound from a video", Music, "/convert/mp4-to-mp3", ["video"]],
    ["m4a-to-mp3", "M4A to MP3", "Play voice memos anywhere", Music, "/convert/m4a-to-mp3"],
    ["wav-to-mp3", "WAV to MP3", "Make recordings much smaller", Music, "/convert/wav-to-mp3"],
    ["audio-converter", "Audio Converter", "Change between all audio formats", Music, "/convert/audio"],
    ["mp3-to-wav", "MP3 to WAV", "For audio editing apps", Music, "/convert/mp3-to-wav"],
    ["flac-to-mp3", "FLAC to MP3", "Fit more music on your phone", Music, "/convert/flac-to-mp3"],
    ["aac-to-mp3", "AAC to MP3", "Play AAC files anywhere", Music, "/convert/aac-to-mp3"],
    ["ogg-to-mp3", "OGG to MP3", "Play OGG files anywhere", Music, "/convert/ogg-to-mp3"],
    ["flac-to-wav", "FLAC to WAV", "For editors that don't open FLAC", Music, "/convert/audio?from=flac&to=wav"],
    ["mp3-to-aac", "MP3 to AAC", "For apps that ask for AAC", Music, "/convert/audio?from=mp3&to=aac"],
    ["mp3-to-ogg", "MP3 to OGG", "For games and open-source apps", Music, "/convert/audio?from=mp3&to=ogg"],
    ["wav-to-aac", "WAV to AAC", "Small files for Apple devices", Music, "/convert/audio?from=wav&to=aac"],
    ["mov-to-mp3", "MOV to MP3", "Save the sound from an iPhone video", Music, "/convert/video?from=mov&to=mp3", ["video"]],
    ["mkv-to-mp3", "MKV to MP3", "Save the sound from an MKV video", Music, "/convert/video?from=mkv&to=mp3", ["video"]],
    ["avi-to-mp3", "AVI to MP3", "Save the sound from an AVI video", Music, "/convert/video?from=avi&to=mp3", ["video"]],
  ]),

  ...group("document", [
    ["document-converter", "Document Converter", "Word, PowerPoint, PDF, web and text", Files, "/convert/documents"],
    ["pptx-to-docx", "PowerPoint to Word", "Turn PPTX slides into a Word file", Presentation, "/convert/pptx-to-docx"],
    ["docx-to-txt", "Word to TXT", "Keep the words, drop the layout", FileText, "/convert/docx-to-txt"],
    ["legacy-ppt-to-docx", "PPT to Word", "For older .ppt presentations", Presentation, "/convert/ppt-to-docx"],
    ["pptx-to-html", "PPTX to HTML", "Turn slides into a web page", Code2, "/convert/documents?from=pptx&to=html"],
    ["pptx-to-txt", "PPTX to TXT", "Copy out slide text and notes", FileText, "/convert/documents?from=pptx&to=txt"],
    ["ppt-to-txt", "PPT to TXT", "Copy text out of older slides", FileText, "/convert/documents?from=ppt&to=txt"],
    ["html-to-txt", "HTML to TXT", "Copy the text out of a web page", FileText, "/convert/documents?from=html&to=txt"],
    ["txt-to-html", "TXT to HTML", "Turn plain text into a web page", Code2, "/convert/documents?from=txt&to=html"],
  ]),

  ...group("data", [
    ["create-zip", "Create ZIP", "Put several files into one ZIP", Archive, "/convert/create-zip"],
    ["extract-zip", "Extract ZIP", "Open a ZIP and save what's inside", FolderOpen, "/convert/extract-zip"],
    ["json-to-csv", "JSON to CSV", "Open JSON data in Excel or Sheets", FileSpreadsheet, "/convert/json-to-csv"],
    ["csv-to-json", "CSV to JSON", "Turn a spreadsheet into JSON", FileCode, "/convert/csv-to-json"],
    ["data-studio", "Data Converter", "JSON, CSV and XML, by file or paste", FileSpreadsheet, "/convert/data"],
    ["json-to-xml", "JSON to XML", "For systems that ask for XML", Code2, "/convert/json-to-xml"],
    ["xml-to-json", "XML to JSON", "Make XML easier to work with", FileCode, "/convert/xml-to-json"],
  ]),
];

export const TOOL_COUNT = TOOLS_CATALOG.length;

const BY_ID = new Map(TOOLS_CATALOG.map((tool) => [tool.id, tool]));

export const toolsById = (ids: readonly string[]): CatalogTool[] =>
  ids.flatMap((id) => BY_ID.get(id) ?? []);

/** Tools mainly about this category come first, then those that only touch on it. */
export const toolsIn = (category: ToolCategoryId): CatalogTool[] => [
  ...TOOLS_CATALOG.filter((tool) => tool.categories[0] === category),
  ...TOOLS_CATALOG.filter((tool) => tool.categories.indexOf(category) > 0),
];

/** Shown first on the homepage. An editorial pick of everyday jobs, not usage data. */
export const POPULAR_TOOLS = toolsById([
  "merge-pdf",
  "compress-pdf",
  "split-pdf",
  "jpg-to-pdf",
  "heic-to-jpg",
  "smart-compressor",
  "word-to-pdf",
  "mp4-to-mp3",
  "protect-pdf",
  "ai-photo-enhancer",
  "mov-to-mp4",
  "create-zip",
]);

/** Best matches first: names that start with the words, then names, then descriptions. */
export function searchTools(query: string): CatalogTool[] {
  const words = query.toLowerCase().replace(/[.,]/g, " ").split(/\s+/).filter((w) => w && w !== "to");
  if (words.length === 0) return TOOLS_CATALOG;
  const score = (tool: CatalogTool): number => {
    const title = tool.title.toLowerCase();
    const label = TOOL_CATEGORIES.filter((c) => tool.categories.includes(c.id)).map((c) => c.label).join(" ");
    const rest = `${tool.desc} ${label} ${tool.href}`.toLowerCase();
    let total = 0;
    for (const word of words) {
      if (title.startsWith(word)) total += 4;
      else if (title.includes(word)) total += 3;
      else if (rest.includes(word)) total += 1;
      else return 0;
    }
    return total;
  };
  return TOOLS_CATALOG.map((tool) => ({ tool, points: score(tool) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .map(({ tool }) => tool);
}

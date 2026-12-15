import jsPDF from "jspdf";
import JSZip from "jszip";
import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  TextRun,
  ImageRun,
  AlignmentType,
  BorderStyle,
} from "docx";
import {
  parsePptxVisual,
  renderVisualSlideToCanvasDataUrl,
  renderVisualSlideToJsPdf,
} from "./pptx-visual-renderer";
import {
  mapLegacySymbolCode,
  normalizeForJsPdfWinAnsi,
  readImageDimensions,
  replacePuaSymbols,
} from "./unicode-symbols";
import {
  renderStyledDocumentToPdf,
  type StyledDocBlock,
  type StyledDocumentSpec,
  type StyledRun,
  type StyledTableCell,
} from "./unicode-pdf-renderer";

export interface PresentationSlide {
  slideNumber: number;
  title: string;
  subtitles: string[];
  bulletPoints: string[];
  bodyParagraphs: string[];
  notes?: string;
  images: Array<{
    name: string;
    dataUrl: string;
    mimeType: string;
    uint8Array?: Uint8Array;
    pdfFormat?: "PNG" | "JPEG" | "WEBP" | null;
    docxType?: "png" | "jpg" | "gif" | null;
    width?: number;
    height?: number;
  }>;
}

export interface ParsedPresentation {
  title: string;
  slideCount: number;
  slides: PresentationSlide[];
  widthMm: number;
  heightMm: number;
  orientation: "landscape" | "portrait";
}

// ─────────────────────────────────────────────────────────────────────────────
// 0. XML, Path, and Binary Media Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getTags(parent: globalThis.Document | Element, localName: string): Element[] {
  if (typeof parent.getElementsByTagNameNS === "function") {
    const nsNodes = parent.getElementsByTagNameNS("*", localName);
    if (nsNodes && nsNodes.length > 0) {
      return Array.from(nsNodes);
    }
  }
  const directNodes = parent.getElementsByTagName(localName);
  if (directNodes && directNodes.length > 0) {
    return Array.from(directNodes);
  }
  return [];
}

function getAttr(el: Element, localName: string): string {
  const direct = el.getAttribute(localName);
  if (direct !== null) return direct;
  const commonPrefixes = ["r", "w", "a", "p"];
  for (const prefix of commonPrefixes) {
    const prefixed = el.getAttribute(`${prefix}:${localName}`);
    if (prefixed !== null) return prefixed;
  }
  if (el.attributes) {
    for (let i = 0; i < el.attributes.length; i++) {
      const attr = el.attributes[i];
      if (
        attr.localName === localName ||
        attr.name === localName ||
        attr.name.endsWith(`:${localName}`)
      ) {
        return attr.value;
      }
    }
  }
  return "";
}

function resolveZipPath(baseDir: string, target: string): string {
  const normalizedTarget = target.replace(/\\/g, "/").trim();
  if (!normalizedTarget) return "";
  if (normalizedTarget.startsWith("/")) {
    return normalizedTarget.replace(/^\/+/, "");
  }
  const baseParts = baseDir ? baseDir.split("/").filter(Boolean) : [];
  const targetParts = normalizedTarget.split("/").filter(Boolean);
  const stack = [...baseParts];
  for (const part of targetParts) {
    if (part === ".") continue;
    if (part === "..") {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join("/");
}

function detectRasterImage(bytes: Uint8Array): {
  mimeType: "image/png" | "image/jpeg" | "image/gif" | "image/webp";
  pdfFormat: "PNG" | "JPEG" | "WEBP" | null;
  docxType: "png" | "jpg" | "gif" | null;
} | null {
  if (!bytes || bytes.length < 12) return null;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mimeType: "image/png", pdfFormat: "PNG", docxType: "png" };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", pdfFormat: "JPEG", docxType: "jpg" };
  }
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { mimeType: "image/gif", pdfFormat: null, docxType: "gif" };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", pdfFormat: "WEBP", docxType: null };
  }
  return null;
}

function sanitizeText(text: string): string {
  return replacePuaSymbols(text)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractInlineOoxmlText(container: Element): string {
  let out = "";
  const walk = (node: Node) => {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const ln = el.localName || (el.tagName.includes(":") ? el.tagName.split(":")[1] : el.tagName);
    if (ln === "t" || ln === "delText") {
      out += replacePuaSymbols(el.textContent || "");
      return;
    }
    if (ln === "sym") {
      const font = getAttr(el, "typeface") || getAttr(el, "font");
      const ch = getAttr(el, "char");
      out += mapLegacySymbolCode(ch, font);
      return;
    }
    if (ln === "tab") {
      out += "\t";
      return;
    }
    if (ln === "br" || ln === "cr") {
      out += "\n";
      return;
    }
    const children = el.childNodes;
    if (children) {
      for (let i = 0; i < children.length; i++) {
        walk(children[i]);
      }
    }
  };
  walk(container);
  return out;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. PPTX OpenXML Parsing
// ─────────────────────────────────────────────────────────────────────────────

export async function parsePptx(file: File): Promise<ParsedPresentation> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const domParser = new DOMParser();

  // 1. Determine presentation dimensions from ppt/presentation.xml
  let widthMm = 297; // Default 16:9 landscape widescreen width (approx A4 landscape)
  let heightMm = 167;
  let orientation: "landscape" | "portrait" = "landscape";

  const presXmlFile = zip.file("ppt/presentation.xml");
  if (presXmlFile) {
    try {
      const presXml = await presXmlFile.async("text");
      const presDoc = domParser.parseFromString(presXml, "text/xml");
      const sldSz = getTags(presDoc, "sldSz")[0];
      if (sldSz) {
        const cx = parseInt(getAttr(sldSz, "cx") || "9144000", 10);
        const cy = parseInt(getAttr(sldSz, "cy") || "5143500", 10);
        // 1 inch = 914400 EMUs, 1 mm = 36000 EMUs
        const parsedW = Math.round(cx / 36000);
        const parsedH = Math.round(cy / 36000);
        if (parsedW >= 50 && parsedW <= 1000 && parsedH >= 50 && parsedH <= 1000) {
          widthMm = parsedW;
          heightMm = parsedH;
          orientation = widthMm >= heightMm ? "landscape" : "portrait";
        }
      }
    } catch (e) {
      console.warn("Could not parse presentation.xml dimensions:", e);
    }
  }

  // 2. Discover slides in order
  const slideFileRegex = /^ppt\/slides\/slide(\d+)\.xml$/i;
  const discoveredSlideFiles = Object.keys(zip.files).filter((path) =>
    slideFileRegex.test(path)
  );

  // Sort discovered slides numerically (slide1, slide2, ..., slide10)
  discoveredSlideFiles.sort((a, b) => {
    const numA = parseInt(a.match(slideFileRegex)?.[1] || "0", 10);
    const numB = parseInt(b.match(slideFileRegex)?.[1] || "0", 10);
    return numA - numB;
  });

  const slidePaths = discoveredSlideFiles;
  const slides: PresentationSlide[] = [];

  for (let sIdx = 0; sIdx < slidePaths.length; sIdx++) {
    const slidePath = slidePaths[sIdx];
    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;

    const slideNumber = sIdx + 1;
    const slideXmlText = await slideFile.async("text");
    const slideDoc = domParser.parseFromString(slideXmlText, "text/xml");

    let slideTitle = "";
    const subtitles: string[] = [];
    const bulletPoints: string[] = [];
    const bodyParagraphs: string[] = [];

    // Parse slide image relationships (ppt/slides/_rels/slideX.xml.rels)
    const slideRelPath = slidePath.replace(/^ppt\/slides\//i, "ppt/slides/_rels/") + ".rels";
    const slideRelsFile = zip.file(slideRelPath);
    const imageTargetMap: Record<string, string> = {};

    if (slideRelsFile) {
      try {
        const sRelsXml = await slideRelsFile.async("text");
        const sRelsDoc = domParser.parseFromString(sRelsXml, "text/xml");
        const rels = getTags(sRelsDoc, "Relationship");
        for (let r = 0; r < rels.length; r++) {
          const id = getAttr(rels[r], "Id");
          const target = getAttr(rels[r], "Target");
          const type = getAttr(rels[r], "Type");
          if (id && target && type && type.toLowerCase().includes("image")) {
            const cleanTarget = resolveZipPath("ppt/slides", target);
            if (cleanTarget) {
              imageTargetMap[id] = cleanTarget;
            }
          }
        }
      } catch (e) {
        console.warn(`Could not parse relations for ${slidePath}:`, e);
      }
    }

    // Extract shapes (<p:sp> or <sp>)
    const shapes = getTags(slideDoc, "sp");
    for (let spIdx = 0; spIdx < shapes.length; spIdx++) {
      const sp = shapes[spIdx];

      const ph = getTags(sp, "ph")[0];
      const phType = ph ? getAttr(ph, "type") : "";
      const isTitleShape =
        phType === "title" || phType === "ctrTitle" || (!slideTitle && spIdx === 0);
      const isSubTitleShape = phType === "subTitle";

      const txBody = getTags(sp, "txBody")[0];
      if (!txBody) continue;

      const paragraphs = getTags(txBody, "p");
      for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
        const p = paragraphs[pIdx];

        const paraText = sanitizeText(extractInlineOoxmlText(p));
        if (!paraText) continue;

        if (isTitleShape && !slideTitle) {
          slideTitle = paraText;
        } else if (isSubTitleShape) {
          subtitles.push(paraText);
        } else {
          const pPr = getTags(p, "pPr")[0];
          const lvl = pPr ? parseInt(getAttr(pPr, "lvl") || "0", 10) : 0;
          const hasBuChar = pPr ? getTags(pPr, "buChar").length : 0;
          const hasBuAutoNum = pPr ? getTags(pPr, "buAutoNum").length : 0;

          if (
            lvl > 0 ||
            hasBuChar > 0 ||
            hasBuAutoNum > 0 ||
            paraText.startsWith("•") ||
            paraText.startsWith("-")
          ) {
            const cleanBullet = paraText.replace(/^[•\-\*\s]+/, "").trim();
            if (cleanBullet) bulletPoints.push(cleanBullet);
          } else {
            bodyParagraphs.push(paraText);
          }
        }
      }
    }

    // Also extract text from tables (<a:tbl> or <tbl>)
    const tables = getTags(slideDoc, "tbl");
    for (let tb = 0; tb < tables.length; tb++) {
      const rows = getTags(tables[tb], "tr");
      for (let r = 0; r < rows.length; r++) {
        const cells = getTags(rows[r], "tc");
        const cellTexts: string[] = [];
        for (let c = 0; c < cells.length; c++) {
          const cleanedCell = sanitizeText(extractInlineOoxmlText(cells[c]));
          if (cleanedCell) cellTexts.push(cleanedCell);
        }
        if (cellTexts.length > 0) {
          bodyParagraphs.push(cellTexts.join("  |  "));
        }
      }
    }

    // Fallback for text in grouped/SmartArt nodes when no <sp> text was found
    if (!slideTitle && subtitles.length === 0 && bulletPoints.length === 0 && bodyParagraphs.length === 0) {
      const fallbackParagraphs = getTags(slideDoc, "p");
      for (let pIdx = 0; pIdx < fallbackParagraphs.length; pIdx++) {
        const text = sanitizeText(extractInlineOoxmlText(fallbackParagraphs[pIdx]));
        if (text) bodyParagraphs.push(text);
      }
    }

    // Extract embedded slide images (validated by binary magic bytes + exact dimensions)
    const images: PresentationSlide["images"] = [];
    const pics = getTags(slideDoc, "pic");
    for (let picIdx = 0; picIdx < pics.length; picIdx++) {
      const pic = pics[picIdx];
      const blip = getTags(pic, "blip")[0];
      if (!blip) continue;
      const embedId = getAttr(blip, "embed");
      const mediaPath = imageTargetMap[embedId];
      if (!mediaPath) continue;

      const mediaFile =
        zip.file(mediaPath) ||
        zip.file(mediaPath.replace(/^\/+/, ""));
      if (!mediaFile) continue;

      try {
        const uint8 = await mediaFile.async("uint8array");
        const detected = detectRasterImage(uint8);
        if (!detected) {
          // Skip non-raster formats (EMF/WMF/SVG/TIFF) that crash jsPDF or corrupt DOCX
          continue;
        }
        const base64 = await mediaFile.async("base64");
        const dataUrl = `data:${detected.mimeType};base64,${base64}`;
        const ext = mediaPath.split(".").pop()?.toLowerCase() || "png";

        // Determine aspect-true dimensions from slide <a:ext> first, then binary header
        let imgW: number | undefined;
        let imgH: number | undefined;
        const extEl = getTags(pic, "ext")[0];
        if (extEl) {
          const cx = parseInt(getAttr(extEl, "cx") || "0", 10);
          const cy = parseInt(getAttr(extEl, "cy") || "0", 10);
          if (cx > 0 && cy > 0) {
            // 1 inch = 914400 EMU = 96 CSS px => 1 px = 9525 EMU
            imgW = Math.max(16, Math.round(cx / 9525));
            imgH = Math.max(16, Math.round(cy / 9525));
          }
        }
        if (!imgW || !imgH) {
          const binDims = readImageDimensions(uint8);
          if (binDims) {
            imgW = binDims.width;
            imgH = binDims.height;
          }
        }

        images.push({
          name: mediaPath.split("/").pop() || `image-${picIdx + 1}.${ext}`,
          dataUrl,
          mimeType: detected.mimeType,
          uint8Array: uint8,
          pdfFormat: detected.pdfFormat,
          docxType: detected.docxType,
          width: imgW,
          height: imgH,
        });
      } catch (imgErr) {
        console.warn(`Could not load media ${mediaPath}:`, imgErr);
      }
    }

    // Extract speaker notes if present
    let notes = "";
    const noteFile = zip.file(`ppt/notesSlides/notesSlide${slideNumber}.xml`);
    if (noteFile) {
      try {
        const noteXml = await noteFile.async("text");
        const noteDoc = domParser.parseFromString(noteXml, "text/xml");
        const noteTexts = getTags(noteDoc, "t");
        const noteArr: string[] = [];
        for (let nt = 0; nt < noteTexts.length; nt++) {
          const t = sanitizeText(noteTexts[nt].textContent || "");
          if (t && !noteArr.includes(t)) noteArr.push(t);
        }
        notes = noteArr.join(" ");
      } catch (e) {
        console.warn(`Could not parse notes for slide ${slideNumber}:`, e);
      }
    }

    // Default title fallback if none found
    if (!slideTitle) {
      slideTitle = bodyParagraphs.length > 0 ? bodyParagraphs[0].slice(0, 60) : `Slide ${slideNumber}`;
      if (bodyParagraphs.length > 0 && slideTitle === bodyParagraphs[0].slice(0, 60)) {
        bodyParagraphs.shift();
      }
    }

    slides.push({
      slideNumber,
      title: slideTitle,
      subtitles,
      bulletPoints,
      bodyParagraphs,
      notes: notes || undefined,
      images,
    });
  }

  const docTitle =
    slides.length > 0 && slides[0].title
      ? slides[0].title
      : file.name.replace(/\.[^/.]+$/, "");

  return {
    title: docTitle,
    slideCount: slides.length,
    slides,
    widthMm,
    heightMm,
    orientation,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Legacy PPT (Binary OLE2 PowerPoint) Parsing
// ─────────────────────────────────────────────────────────────────────────────

function isLikelyReadableText(str: string): boolean {
  if (!str || str.length < 2) return false;
  let printable = 0;
  let alphaNum = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      printable++;
      if (
        (code >= 48 && code <= 57) ||
        (code >= 65 && code <= 90) ||
        (code >= 97 && code <= 122)
      ) {
        alphaNum++;
      }
    } else if (code >= 160 && code <= 0x2fff) {
      printable++;
      alphaNum++;
    }
  }
  return printable / str.length >= 0.85 && alphaNum >= 2;
}

function extractPptBinaryTextAtoms(bytes: Uint8Array): string[] {
  const results: string[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const limit = bytes.length - 8;

  for (let offset = 0; offset <= limit; offset++) {
    const verInst = view.getUint16(offset, true);
    const recVer = verInst & 0x000f;
    if (recVer !== 0) continue;

    const recType = view.getUint16(offset + 2, true);
    if (recType !== 0x0fa0 && recType !== 0x0fa8) continue;

    const recLen = view.getUint32(offset + 4, true);
    if (recLen === 0 || recLen > 200_000 || offset + 8 + recLen > bytes.length) {
      continue;
    }

    if (recType === 0x0fa0) {
      // TextCharsAtom: UTF-16LE
      if (recLen % 2 !== 0) continue;
      let text = "";
      for (let i = 0; i < recLen; i += 2) {
        const code = view.getUint16(offset + 8 + i, true);
        if (code === 0x000d || code === 0x000a || code === 0x000b) {
          text += "\n";
        } else if (code >= 32 && code !== 0xffff && code !== 0xfffe) {
          text += String.fromCharCode(code);
        }
      }
      const lines = text
        .split("\n")
        .map((l) => sanitizeText(l))
        .filter((l) => isLikelyReadableText(l));
      if (lines.length > 0) {
        results.push(...lines);
        offset += 8 + recLen - 1;
      }
    } else if (recType === 0x0fa8) {
      // TextBytesAtom: Latin-1 / Windows-1252
      let text = "";
      for (let i = 0; i < recLen; i++) {
        const code = bytes[offset + 8 + i];
        if (code === 0x0d || code === 0x0a || code === 0x0b) {
          text += "\n";
        } else if (code >= 32 && code <= 126) {
          text += String.fromCharCode(code);
        } else if (code >= 160) {
          text += String.fromCharCode(code);
        }
      }
      const lines = text
        .split("\n")
        .map((l) => sanitizeText(l))
        .filter((l) => isLikelyReadableText(l));
      if (lines.length > 0) {
        results.push(...lines);
        offset += 8 + recLen - 1;
      }
    }
  }

  return results;
}

export async function parseLegacyPpt(file: File): Promise<ParsedPresentation> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const ignoredWords = new Set([
    "PowerPoint Document",
    "Current User",
    "Times New Roman",
    "Arial",
    "Calibri",
    "Tahoma",
    "Verdana",
    "Microsoft PowerPoint",
    "DocumentSummaryInformation",
    "SummaryInformation",
    "Root Entry",
    "Pictures",
    "Title",
    "Default Design",
    "Click to edit Master title style",
    "Click to edit Master text styles",
  ]);

  // 1. Primary: parse authentic PowerPoint TextCharsAtom (0x0FA0) and TextBytesAtom (0x0FA8) records
  const extractedStrings = extractPptBinaryTextAtoms(bytes);

  // 2. Fallback: only if zero binary text atoms were found, scan strict UTF-16LE runs
  if (extractedStrings.length === 0) {
    let utf16Buf: number[] = [];
    for (let i = 0; i < bytes.length - 1; i += 2) {
      const b1 = bytes[i];
      const b2 = bytes[i + 1];
      if (b2 === 0 && b1 >= 32 && b1 <= 126) {
        utf16Buf.push(b1);
      } else {
        if (utf16Buf.length >= 4) {
          extractedStrings.push(String.fromCharCode(...utf16Buf));
        }
        utf16Buf = [];
      }
    }
    if (utf16Buf.length >= 4) {
      extractedStrings.push(String.fromCharCode(...utf16Buf));
    }
  }

  const validLines: string[] = [];
  for (const str of extractedStrings) {
    const trimmed = sanitizeText(str);
    if (
      trimmed.length > 2 &&
      !ignoredWords.has(trimmed) &&
      !trimmed.startsWith("<?xml") &&
      !trimmed.startsWith("<") &&
      isLikelyReadableText(trimmed)
    ) {
      if (!validLines.includes(trimmed)) {
        validLines.push(trimmed);
      }
    }
  }

  const slides: PresentationSlide[] = [];
  const chunkSize = Math.max(3, Math.min(6, Math.ceil(validLines.length / 5) || 4));

  for (let i = 0; i < validLines.length; i += chunkSize) {
    const chunk = validLines.slice(i, i + chunkSize);
    const slideNumber = Math.floor(i / chunkSize) + 1;
    const title = chunk[0] || `Slide ${slideNumber}`;
    const rest = chunk.slice(1);

    const bulletPoints: string[] = [];
    const bodyParagraphs: string[] = [];

    rest.forEach((line) => {
      if (line.length < 80) {
        bulletPoints.push(line);
      } else {
        bodyParagraphs.push(line);
      }
    });

    slides.push({
      slideNumber,
      title,
      subtitles: [],
      bulletPoints,
      bodyParagraphs,
      images: [],
    });
  }

  if (slides.length === 0) {
    slides.push({
      slideNumber: 1,
      title: file.name.replace(/\.[^/.]+$/, ""),
      subtitles: ["PowerPoint Presentation Document"],
      bulletPoints: ["Document converted via Switchr in-browser presentation engine."],
      bodyParagraphs: [],
      images: [],
    });
  }

  return {
    title: slides[0].title || file.name.replace(/\.[^/.]+$/, ""),
    slideCount: slides.length,
    slides,
    widthMm: 297,
    heightMm: 167,
    orientation: "landscape",
  };
}

export async function parsePresentation(file: File): Promise<ParsedPresentation> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const buffer = await file.arrayBuffer();
  const header = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  const isZipArchive = header.length >= 2 && header[0] === 0x50 && header[1] === 0x4b;

  if (isZipArchive || ext === "pptx" || ext === "ppsx" || ext === "potx") {
    try {
      return await parsePptx(file);
    } catch (err) {
      console.warn("PPTX XML parsing encountered an issue, falling back to stream parsing:", err);
      return await parseLegacyPpt(file);
    }
  }
  return await parseLegacyPpt(file);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Presentation to PDF (Landscape Presentation Deck)
// ─────────────────────────────────────────────────────────────────────────────

export interface PresentationToPdfOptions {
  theme?: "modern-dark" | "clean-light";
  includeSlideNumbers?: boolean;
}

export async function presentationToPdf(
  file: File,
  options: PresentationToPdfOptions = {},
  onProgress?: (progress: number) => void
): Promise<Blob> {
  if (onProgress) onProgress(0.08);

  // ── 1. High-Fidelity Visual PPTX Renderer (Preserves backgrounds, gradients, colors, fonts, shapes, tables & layout) ──
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const rawBuffer = await file.arrayBuffer();
  const magic = new Uint8Array(rawBuffer, 0, Math.min(4, rawBuffer.byteLength));
  const isZipArchive = magic.length >= 2 && magic[0] === 0x50 && magic[1] === 0x4b;

  if (isZipArchive || ext === "pptx" || ext === "ppsx" || ext === "potx") {
    try {
      const visual = await parsePptxVisual(file);
      if (visual.slides.length > 0) {
        if (onProgress) onProgress(0.3);
        const pdf = new jsPDF({
          orientation: visual.orientation,
          unit: "pt",
          format: [visual.widthPt, visual.heightPt],
        });

        for (let s = 0; s < visual.slides.length; s++) {
          const slide = visual.slides[s];
          if (s > 0) {
            pdf.addPage([visual.widthPt, visual.heightPt], visual.orientation);
          }

          const renderedDataUrl = await renderVisualSlideToCanvasDataUrl(slide);
          if (renderedDataUrl) {
            pdf.addImage(
              renderedDataUrl,
              "JPEG",
              0,
              0,
              visual.widthPt,
              visual.heightPt,
              undefined,
              "FAST"
            );
          } else {
            renderVisualSlideToJsPdf(pdf, slide);
          }

          if (onProgress) {
            onProgress(0.3 + (0.68 * (s + 1)) / visual.slides.length);
          }
        }

        if (onProgress) onProgress(1.0);
        return pdf.output("blob");
      }
    } catch (visualErr) {
      console.warn("Visual PPTX rendering encountered an issue, falling back to structured deck:", visualErr);
    }
  }

  // ── 2. Structured Deck Fallback (for legacy binary .ppt files) ──
  const presentation = await parsePresentation(file);
  if (onProgress) onProgress(0.35);

  const rawWidth = presentation.widthMm || 297;
  const rawHeight = presentation.heightMm || 167;
  const widthMm = Math.max(100, Math.min(600, rawWidth));
  const heightMm = Math.max(100, Math.min(600, rawHeight));
  const orientation = presentation.orientation || (widthMm >= heightMm ? "landscape" : "portrait");
  const slides =
    presentation.slides.length > 0
      ? presentation.slides
      : [
          {
            slideNumber: 1,
            title: presentation.title || file.name.replace(/\.[^/.]+$/, ""),
            subtitles: [],
            bulletPoints: [],
            bodyParagraphs: ["Empty presentation slide"],
            images: [],
          },
        ];
  const isDark = options.theme === "modern-dark";

  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: [widthMm, heightMm],
  });

  const totalSlides = slides.length || 1;

  for (let s = 0; s < slides.length; s++) {
    const slide = slides[s];
    if (s > 0) {
      pdf.addPage([widthMm, heightMm], orientation);
    }

    // ── 1. Background Styling ──
    if (isDark) {
      pdf.setFillColor(15, 23, 42); // slate-900
      pdf.rect(0, 0, widthMm, heightMm, "F");

      pdf.setFillColor(30, 41, 59); // slate-800
      pdf.roundedRect(8, 8, widthMm - 16, heightMm - 16, 4, 4, "F");

      pdf.setDrawColor(51, 65, 85); // slate-700
      pdf.setLineWidth(0.5);
      pdf.roundedRect(8, 8, widthMm - 16, heightMm - 16, 4, 4, "D");
    } else {
      pdf.setFillColor(248, 250, 252); // slate-50
      pdf.rect(0, 0, widthMm, heightMm, "F");

      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(8, 8, widthMm - 16, heightMm - 16, 4, 4, "F");

      pdf.setDrawColor(226, 232, 240); // slate-200
      pdf.setLineWidth(0.6);
      pdf.roundedRect(8, 8, widthMm - 16, heightMm - 16, 4, 4, "D");
    }

    // ── 2. Top Header Banner & Slide Title ──
    pdf.setFillColor(99, 102, 241); // indigo-500 accent
    pdf.rect(16, 16, 4, 16, "F");

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);
    pdf.setTextColor(isDark ? 248 : 15, isDark ? 250 : 23, isDark ? 252 : 42);

    const titleMaxWidth = widthMm - 75;
    const splitTitle = pdf.splitTextToSize(
      normalizeForJsPdfWinAnsi(slide.title || `Slide ${slide.slideNumber}`),
      titleMaxWidth
    );
    pdf.text(splitTitle, 24, 23);

    let currentY = 25 + splitTitle.length * 6;
    if (slide.subtitles && slide.subtitles.length > 0) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.setTextColor(isDark ? 148 : 100, isDark ? 163 : 116, isDark ? 184 : 139);
      for (const sub of slide.subtitles) {
        pdf.text(normalizeForJsPdfWinAnsi(sub), 24, currentY);
        currentY += 5.5;
      }
    }

    // Slide Number Badge
    if (options.includeSlideNumbers !== false) {
      const badgeText = `${slide.slideNumber} / ${totalSlides}`;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.setFillColor(isDark ? 51 : 241, isDark ? 65 : 245, isDark ? 85 : 249);
      pdf.roundedRect(widthMm - 36, 16, 20, 7, 2, 2, "F");
      pdf.setTextColor(isDark ? 203 : 71, isDark ? 213 : 85, isDark ? 225 : 105);
      pdf.text(badgeText, widthMm - 26, 20.8, { align: "center" });
    }

    currentY = Math.max(currentY + 2, 34);
    pdf.setDrawColor(isDark ? 51 : 226, isDark ? 65 : 232, isDark ? 85 : 240);
    pdf.setLineWidth(0.3);
    pdf.line(16, currentY, widthMm - 16, currentY);
    currentY += 8;

    // ── 3. Content Layout ──
    const pdfImages = (slide.images || []).filter((img) => img.pdfFormat);
    const hasImages = pdfImages.length > 0;
    const hasBodyText =
      (slide.bulletPoints && slide.bulletPoints.length > 0) ||
      (slide.bodyParagraphs && slide.bodyParagraphs.length > 0);
    const contentWidth = hasImages ? (widthMm - 40) * 0.62 : widthMm - 40;
    const imageStartX = widthMm - 16 - (widthMm - 40) * 0.35;

    // Bullet Points
    if (slide.bulletPoints && slide.bulletPoints.length > 0) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(12);

      for (let b = 0; b < slide.bulletPoints.length; b++) {
        if (currentY > heightMm - 24) break;

        const bullet = normalizeForJsPdfWinAnsi(sanitizeText(slide.bulletPoints[b]));
        if (!bullet) continue;
        pdf.setFillColor(99, 102, 241);
        pdf.circle(20, currentY - 1.2, 1.3, "F");

        pdf.setTextColor(isDark ? 226 : 51, isDark ? 232 : 65, isDark ? 240 : 85);
        const splitBullet = pdf.splitTextToSize(bullet, contentWidth - 10);
        pdf.text(splitBullet, 25, currentY);
        currentY += splitBullet.length * 5.8 + 3.5;
      }
    }

    // Body Paragraphs
    if (slide.bodyParagraphs && slide.bodyParagraphs.length > 0) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.setTextColor(isDark ? 203 : 71, isDark ? 213 : 85, isDark ? 225 : 105);

      for (let p = 0; p < slide.bodyParagraphs.length; p++) {
        if (currentY > heightMm - 20) break;

        const para = normalizeForJsPdfWinAnsi(sanitizeText(slide.bodyParagraphs[p]));
        if (!para) continue;
        const splitPara = pdf.splitTextToSize(para, contentWidth);
        pdf.text(splitPara, 20, currentY);
        currentY += splitPara.length * 5.2 + 4;
      }
    }

    // Render Embedded Image (centered full-width for image-only slides, right column otherwise)
    if (hasImages && pdfImages[0]) {
      try {
        const img = pdfImages[0];
        const imgFormat = img.pdfFormat || "PNG";
        if (!hasBodyText) {
          const maxW = widthMm - 48;
          const maxH = heightMm - currentY - 20;
          pdf.addImage(img.dataUrl, imgFormat, 24, currentY, maxW, Math.max(40, maxH), undefined, "FAST");
        } else {
          const maxImgWidth = (widthMm - 40) * 0.35;
          const maxImgHeight = heightMm - 60;
          pdf.addImage(img.dataUrl, imgFormat, imageStartX, 42, maxImgWidth, maxImgHeight, undefined, "FAST");
        }
      } catch (imgErr) {
        console.warn(`Failed to render slide image for slide ${slide.slideNumber}:`, imgErr);
      }
    }

    // ── 4. Slide Footer ──
    const footerY = heightMm - 12;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(isDark ? 100 : 148, isDark ? 116 : 163, isDark ? 139 : 184);
    pdf.text(normalizeForJsPdfWinAnsi(presentation.title), 20, footerY);

    if (slide.notes) {
      pdf.text(`Notes: ${normalizeForJsPdfWinAnsi(slide.notes.slice(0, 60))}...`, widthMm / 2, footerY, { align: "center" });
    }

    pdf.text("Converted with Switchr", widthMm - 20, footerY, { align: "right" });

    if (onProgress) {
      onProgress(0.35 + (0.6 * (s + 1)) / totalSlides);
    }
  }

  if (onProgress) onProgress(1.0);
  return pdf.output("blob");
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Presentation to DOCX (Microsoft Word Document)
// ─────────────────────────────────────────────────────────────────────────────

export async function presentationToDocx(
  file: File,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  if (onProgress) onProgress(0.15);

  const presentation = await parsePresentation(file);
  if (onProgress) onProgress(0.4);

  const docChildren: Paragraph[] = [];

  // Document Title Header
  docChildren.push(
    new Paragraph({
      text: presentation.title || "PowerPoint Presentation",
      heading: HeadingLevel.TITLE,
      spacing: { after: 240 },
    })
  );

  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Extracted from "${file.name}" • Total Slides: ${presentation.slideCount} • Generated by Switchr`,
          italics: true,
          color: "666666",
          size: 20,
        }),
      ],
      spacing: { after: 400 },
      border: {
        bottom: {
          color: "CCCCCC",
          space: 4,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
    })
  );

  for (let s = 0; s < presentation.slides.length; s++) {
    const slide = presentation.slides[s];

    // Slide Section Heading
    docChildren.push(
      new Paragraph({
        text: `Slide ${slide.slideNumber}: ${slide.title}`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 360, after: 180 },
      })
    );

    // Subtitles
    if (slide.subtitles && slide.subtitles.length > 0) {
      for (const sub of slide.subtitles) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: sub,
                italics: true,
                color: "4B5563",
                size: 22,
              }),
            ],
            spacing: { after: 120 },
          })
        );
      }
    }

    // Bullet points
    if (slide.bulletPoints && slide.bulletPoints.length > 0) {
      for (const bullet of slide.bulletPoints) {
        docChildren.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: bullet,
                size: 22,
              }),
            ],
            spacing: { after: 100 },
          })
        );
      }
    }

    // Body Paragraphs
    if (slide.bodyParagraphs && slide.bodyParagraphs.length > 0) {
      for (const para of slide.bodyParagraphs) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: para,
                size: 22,
              }),
            ],
            spacing: { after: 140 },
          })
        );
      }
    }

    // Embed slide image if present (preserving exact original aspect ratio!)
    if (slide.images && slide.images.length > 0) {
      for (const img of slide.images) {
        if (img.uint8Array && img.docxType) {
          try {
            const dims =
              img.width && img.height
                ? { width: img.width, height: img.height }
                : readImageDimensions(img.uint8Array) || { width: 480, height: 270 };
            const maxW = 480;
            const maxH = 340;
            let targetW = dims.width;
            let targetH = dims.height;
            if (targetW > maxW) {
              const r = maxW / targetW;
              targetW = maxW;
              targetH = targetH * r;
            }
            if (targetH > maxH) {
              const r = maxH / targetH;
              targetH = maxH;
              targetW = targetW * r;
            }
            targetW = Math.max(24, Math.round(targetW));
            targetH = Math.max(24, Math.round(targetH));

            docChildren.push(
              new Paragraph({
                children: [
                  new ImageRun({
                    data: img.uint8Array,
                    transformation: {
                      width: targetW,
                      height: targetH,
                    },
                    type: img.docxType,
                  }),
                ],
                alignment: AlignmentType.CENTER,
                spacing: { before: 180, after: 200 },
              })
            );
          } catch (imgErr) {
            console.warn(`Could not embed image into DOCX:`, imgErr);
          }
        }
      }
    }

    // Slide Notes
    if (slide.notes) {
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: "Speaker Notes: ",
              bold: true,
              size: 20,
              color: "6B7280",
            }),
            new TextRun({
              text: slide.notes,
              italics: true,
              size: 20,
              color: "6B7280",
            }),
          ],
          spacing: { before: 100, after: 200 },
        })
      );
    }

    if (onProgress) {
      onProgress(0.4 + (0.5 * (s + 1)) / presentation.slides.length);
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  if (onProgress) onProgress(1.0);
  return blob;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Rich OpenXML Word (DOCX) Parser -> PDF, HTML & Text
// ─────────────────────────────────────────────────────────────────────────────

interface DocxStyleDef {
  basedOn?: string;
  fontFamily?: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  colorHex?: string;
  align?: "left" | "center" | "right" | "justify";
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  isHeadingLevel?: number;
}

function getDirectElements(parent: Element, localName?: string): Element[] {
  const out: Element[] = [];
  const nodes = parent.childNodes;
  if (!nodes) return out;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.nodeType === 1) {
      const el = n as Element;
      const ln = el.localName || (el.tagName.includes(":") ? el.tagName.split(":")[1] : el.tagName);
      if (!localName || ln === localName) out.push(el);
    }
  }
  return out;
}

function getFirstDirect(parent: Element | undefined, localName: string): Element | undefined {
  return parent ? getDirectElements(parent, localName)[0] : undefined;
}

function parseBoolTag(parent: Element | undefined, localName: string): boolean | undefined {
  const el = getFirstDirect(parent, localName);
  if (!el) return undefined;
  const val = getAttr(el, "val").toLowerCase();
  if (val === "0" || val === "false" || val === "none" || val === "off") return false;
  return true;
}

async function parseDocxRich(file: File): Promise<StyledDocumentSpec> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXmlFile = zip.file("word/document.xml");
  if (!docXmlFile) {
    throw new Error("Invalid DOCX file: word/document.xml not found");
  }

  const domParser = new DOMParser();
  const docDoc = domParser.parseFromString(await docXmlFile.async("text"), "text/xml");

  // 1. Parse word/styles.xml (docDefaults + style inheritance)
  let defaultFontFamily = "Calibri";
  let defaultFontSizePt = 11;
  const stylesMap: Record<string, DocxStyleDef> = {};

  const stylesFile = zip.file("word/styles.xml");
  if (stylesFile) {
    try {
      const sDoc = domParser.parseFromString(await stylesFile.async("text"), "text/xml");
      const docDefaults = getTags(sDoc, "docDefaults")[0];
      if (docDefaults) {
        const rPrDef = getTags(docDefaults, "rPr")[0];
        const szEl = getFirstDirect(rPrDef, "sz");
        const szHalf = szEl ? parseInt(getAttr(szEl, "val"), 10) : NaN;
        if (!Number.isNaN(szHalf) && szHalf > 0) defaultFontSizePt = szHalf / 2;
        const rFonts = getFirstDirect(rPrDef, "rFonts");
        const asciiFont = rFonts ? getAttr(rFonts, "ascii") || getAttr(rFonts, "hAnsi") : "";
        if (asciiFont && !asciiFont.startsWith("+")) defaultFontFamily = asciiFont;
      }

      for (const st of getTags(sDoc, "style")) {
        const styleId = getAttr(st, "styleId");
        if (!styleId) continue;
        const nameVal = getAttr(getFirstDirect(st, "name") || st, "val").toLowerCase();
        const basedOn = getAttr(getFirstDirect(st, "basedOn") || st, "val") || undefined;
        const pPr = getFirstDirect(st, "pPr");
        const rPr = getFirstDirect(st, "rPr");

        const szEl = getFirstDirect(rPr, "sz");
        const szHalf = szEl ? parseInt(getAttr(szEl, "val"), 10) : NaN;
        const rFonts = getFirstDirect(rPr, "rFonts");
        const fontFamily = rFonts ? getAttr(rFonts, "ascii") || getAttr(rFonts, "hAnsi") || undefined : undefined;
        const colorEl = getFirstDirect(rPr, "color");
        const rawColor = colorEl ? getAttr(colorEl, "val") : "";
        const colorHex = rawColor && rawColor !== "auto" ? `#${rawColor.replace(/^#/, "")}` : undefined;

        const jcVal = pPr ? getAttr(getFirstDirect(pPr, "jc") || pPr, "val") : "";
        const align: DocxStyleDef["align"] =
          jcVal === "center"
            ? "center"
            : jcVal === "right" || jcVal === "end"
            ? "right"
            : jcVal === "both"
            ? "justify"
            : jcVal === "left" || jcVal === "start"
            ? "left"
            : undefined;

        const spacingEl = getFirstDirect(pPr, "spacing");
        const befTwip = spacingEl ? parseInt(getAttr(spacingEl, "before"), 10) : NaN;
        const aftTwip = spacingEl ? parseInt(getAttr(spacingEl, "after"), 10) : NaN;

        let isHeadingLevel: number | undefined;
        const hMatch = (styleId + " " + nameVal).match(/heading\s*([1-6])/i);
        if (hMatch) isHeadingLevel = parseInt(hMatch[1], 10);
        else if (styleId.toLowerCase() === "title" || nameVal === "title") isHeadingLevel = 1;

        stylesMap[styleId] = {
          basedOn,
          fontFamily,
          fontSizePt: !Number.isNaN(szHalf) && szHalf > 0 ? szHalf / 2 : undefined,
          bold: parseBoolTag(rPr, "b"),
          italic: parseBoolTag(rPr, "i"),
          colorHex,
          align,
          spaceBeforePt: !Number.isNaN(befTwip) ? befTwip / 20 : undefined,
          spaceAfterPt: !Number.isNaN(aftTwip) ? aftTwip / 20 : undefined,
          isHeadingLevel,
        };
      }
    } catch {
      // ignore malformed styles.xml
    }
  }

  const resolveStyle = (styleId: string | undefined, depth = 0): DocxStyleDef => {
    if (!styleId || depth > 6) return {};
    const cur = stylesMap[styleId];
    if (!cur) {
      const lower = styleId.toLowerCase();
      if (lower.includes("heading1") || lower === "title") return { fontSizePt: 20, bold: true, isHeadingLevel: 1, spaceBeforePt: 10, spaceAfterPt: 6 };
      if (lower.includes("heading2")) return { fontSizePt: 16, bold: true, isHeadingLevel: 2, spaceBeforePt: 8, spaceAfterPt: 4 };
      if (lower.includes("heading3")) return { fontSizePt: 13.5, bold: true, isHeadingLevel: 3, spaceBeforePt: 6, spaceAfterPt: 3 };
      return {};
    }
    const base = cur.basedOn ? resolveStyle(cur.basedOn, depth + 1) : {};
    const fallbackHeadingSizes: Record<number, number> = { 1: 20, 2: 16, 3: 13.5, 4: 12, 5: 11, 6: 10.5 };
    const hLvl = cur.isHeadingLevel ?? base.isHeadingLevel;
    return {
      fontFamily: cur.fontFamily || base.fontFamily,
      fontSizePt: cur.fontSizePt ?? base.fontSizePt ?? (hLvl ? fallbackHeadingSizes[hLvl] : undefined),
      bold: cur.bold ?? base.bold ?? (hLvl ? true : undefined),
      italic: cur.italic ?? base.italic,
      colorHex: cur.colorHex || base.colorHex,
      align: cur.align || base.align,
      spaceBeforePt: cur.spaceBeforePt ?? base.spaceBeforePt,
      spaceAfterPt: cur.spaceAfterPt ?? base.spaceAfterPt,
      isHeadingLevel: hLvl,
    };
  };

  // 2. Parse word/numbering.xml (bullets & numbered lists)
  const numFmtMap: Record<string, { fmt: string; lvlText: string; font: string }> = {};
  const numberingFile = zip.file("word/numbering.xml");
  if (numberingFile) {
    try {
      const nDoc = domParser.parseFromString(await numberingFile.async("text"), "text/xml");
      const abstractMap: Record<string, Record<string, { fmt: string; lvlText: string; font: string }>> = {};
      for (const abs of getTags(nDoc, "abstractNum")) {
        const absId = getAttr(abs, "abstractNumId");
        if (!absId) continue;
        abstractMap[absId] = {};
        for (const lvl of getDirectElements(abs, "lvl")) {
          const ilvl = getAttr(lvl, "ilvl") || "0";
          const fmt = getAttr(getFirstDirect(lvl, "numFmt") || lvl, "val") || "bullet";
          const lvlText = getAttr(getFirstDirect(lvl, "lvlText") || lvl, "val") || "•";
          const rPr = getFirstDirect(lvl, "rPr");
          const rFonts = getFirstDirect(rPr, "rFonts");
          const font = rFonts ? getAttr(rFonts, "ascii") || getAttr(rFonts, "hAnsi") : "";
          abstractMap[absId][ilvl] = { fmt, lvlText, font };
        }
      }
      for (const num of getTags(nDoc, "num")) {
        const numId = getAttr(num, "numId");
        const absId = getAttr(getFirstDirect(num, "abstractNumId") || num, "val");
        if (numId && absId && abstractMap[absId]) {
          for (const [ilvl, info] of Object.entries(abstractMap[absId])) {
            numFmtMap[`${numId}:${ilvl}`] = info;
          }
        }
      }
    } catch {
      // ignore malformed numbering.xml
    }
  }

  // 3. Parse word/_rels/document.xml.rels for embedded images
  const imageRelMap: Record<string, string> = {};
  const relsFile = zip.file("word/_rels/document.xml.rels");
  if (relsFile) {
    try {
      const rDoc = domParser.parseFromString(await relsFile.async("text"), "text/xml");
      for (const rel of getTags(rDoc, "Relationship")) {
        const id = getAttr(rel, "Id");
        const target = getAttr(rel, "Target");
        const type = getAttr(rel, "Type");
        if (id && target && type.toLowerCase().includes("image")) {
          imageRelMap[id] = resolveZipPath("word", target);
        }
      }
    } catch {
      // ignore
    }
  }

  // 4. Page dimensions & margins from <w:sectPr> (1 pt = 20 twips, default A4 595.28 x 841.89 pt)
  let pageWidthPt = 595.28;
  let pageHeightPt = 841.89;
  const marginsPt = { top: 54, right: 54, bottom: 54, left: 54 };

  const sectPr = getTags(docDoc, "sectPr").slice(-1)[0];
  if (sectPr) {
    const pgSz = getFirstDirect(sectPr, "pgSz") || getTags(sectPr, "pgSz")[0];
    if (pgSz) {
      const wTwip = parseInt(getAttr(pgSz, "w"), 10);
      const hTwip = parseInt(getAttr(pgSz, "h"), 10);
      const orient = getAttr(pgSz, "orient").toLowerCase();
      if (!Number.isNaN(wTwip) && !Number.isNaN(hTwip) && wTwip > 1000 && hTwip > 1000) {
        pageWidthPt = wTwip / 20;
        pageHeightPt = hTwip / 20;
        if (orient === "landscape" && pageWidthPt < pageHeightPt) {
          [pageWidthPt, pageHeightPt] = [pageHeightPt, pageWidthPt];
        }
      }
    }
    const pgMar = getFirstDirect(sectPr, "pgMar") || getTags(sectPr, "pgMar")[0];
    if (pgMar) {
      const t = parseInt(getAttr(pgMar, "top"), 10);
      const r = parseInt(getAttr(pgMar, "right"), 10);
      const b = parseInt(getAttr(pgMar, "bottom"), 10);
      const l = parseInt(getAttr(pgMar, "left"), 10);
      if (!Number.isNaN(t) && t >= 0) marginsPt.top = Math.min(144, t / 20);
      if (!Number.isNaN(r) && r >= 0) marginsPt.right = Math.min(144, r / 20);
      if (!Number.isNaN(b) && b >= 0) marginsPt.bottom = Math.min(144, b / 20);
      if (!Number.isNaN(l) && l >= 0) marginsPt.left = Math.min(144, l / 20);
    }
  }

  // 5. Parse <w:body> elements in document order
  const body = getTags(docDoc, "body")[0] || docDoc.documentElement;
  const blocks: StyledDocBlock[] = [];
  const numCounters: Record<string, number> = {};

  const parseParagraphElement = async (
    p: Element,
    cellDefaults?: { fontSizePt?: number; bold?: boolean }
  ): Promise<StyledDocBlock[]> => {
    const outBlocks: StyledDocBlock[] = [];
    const pPr = getFirstDirect(p, "pPr");
    const pStyleId = pPr ? getAttr(getFirstDirect(pPr, "pStyle") || pPr, "val") : "";
    const styleDef = resolveStyle(pStyleId);

    const jcEl = getFirstDirect(pPr, "jc");
    const jcVal = jcEl ? getAttr(jcEl, "val") : "";
    const align: "left" | "center" | "right" | "justify" =
      jcVal === "center"
        ? "center"
        : jcVal === "right" || jcVal === "end"
        ? "right"
        : jcVal === "both"
        ? "justify"
        : jcVal === "left" || jcVal === "start"
        ? "left"
        : styleDef.align || "left";

    const indEl = getFirstDirect(pPr, "ind");
    let indentPt = indEl ? (parseInt(getAttr(indEl, "left") || getAttr(indEl, "start") || "0", 10) || 0) / 20 : 0;

    const spacingEl = getFirstDirect(pPr, "spacing");
    const spaceBeforePt =
      spacingEl && getAttr(spacingEl, "before")
        ? (parseInt(getAttr(spacingEl, "before"), 10) || 0) / 20
        : styleDef.spaceBeforePt ?? 0;
    const spaceAfterPt =
      spacingEl && getAttr(spacingEl, "after")
        ? (parseInt(getAttr(spacingEl, "after"), 10) || 0) / 20
        : styleDef.spaceAfterPt ?? 5;
    const lineTwip = spacingEl ? parseInt(getAttr(spacingEl, "line"), 10) : NaN;
    const lineRule = spacingEl ? getAttr(spacingEl, "lineRule") : "auto";
    const lineSpacingMult =
      !Number.isNaN(lineTwip) && lineRule !== "exact" && lineTwip > 120
        ? Math.max(1.0, Math.min(2.5, lineTwip / 240))
        : 1.28;

    const shdEl = getFirstDirect(pPr, "shd");
    const shdFill = shdEl ? getAttr(shdEl, "fill") : "";
    const shadingHex = shdFill && shdFill !== "auto" && shdFill !== "FFFFFF" ? `#${shdFill}` : undefined;

    // List bullet / numbering
    let bullet: string | undefined;
    const numPr = getFirstDirect(pPr, "numPr");
    if (numPr) {
      const ilvl = getAttr(getFirstDirect(numPr, "ilvl") || numPr, "val") || "0";
      const numId = getAttr(getFirstDirect(numPr, "numId") || numPr, "val") || "0";
      if (numId !== "0") {
        const key = `${numId}:${ilvl}`;
        const info = numFmtMap[key];
        const lvlNum = parseInt(ilvl, 10) || 0;
        if (indentPt === 0) indentPt = (lvlNum + 1) * 14;
        if (!info || info.fmt === "bullet") {
          const mapped = info ? replacePuaSymbols(info.lvlText, info.font) : "•";
          bullet = mapped.trim() || "•";
        } else {
          numCounters[key] = (numCounters[key] || 0) + 1;
          bullet = `${numCounters[key]}.`;
        }
      }
    }

    const runs: StyledRun[] = [];
    const collectRunsFromContainer = async (container: Element) => {
      for (const child of getDirectElements(container)) {
        const ln = child.localName || (child.tagName.includes(":") ? child.tagName.split(":")[1] : child.tagName);
        if (ln === "hyperlink" || ln === "ins" || ln === "smartTag" || ln === "sdtContent") {
          await collectRunsFromContainer(child);
          continue;
        }
        if (ln !== "r") continue;

        const rPr = getFirstDirect(child, "rPr");
        const rStyleId = rPr ? getAttr(getFirstDirect(rPr, "rStyle") || rPr, "val") : "";
        const rStyle = resolveStyle(rStyleId);

        const szEl = getFirstDirect(rPr, "sz");
        const szHalf = szEl ? parseInt(getAttr(szEl, "val"), 10) : NaN;
        const fontSizePt =
          !Number.isNaN(szHalf) && szHalf > 0
            ? szHalf / 2
            : rStyle.fontSizePt ?? styleDef.fontSizePt ?? cellDefaults?.fontSizePt ?? defaultFontSizePt;

        const bold = parseBoolTag(rPr, "b") ?? rStyle.bold ?? styleDef.bold ?? cellDefaults?.bold ?? false;
        const italic = parseBoolTag(rPr, "i") ?? rStyle.italic ?? styleDef.italic ?? false;
        const uEl = getFirstDirect(rPr, "u");
        const uVal = uEl ? getAttr(uEl, "val") : "";
        const underline = Boolean(uEl && uVal !== "none" && uVal !== "0" && uVal !== "false");
        const strike = parseBoolTag(rPr, "strike") ?? parseBoolTag(rPr, "dstrike") ?? false;

        const vertAlign = rPr ? getAttr(getFirstDirect(rPr, "vertAlign") || rPr, "val") : "";
        const script: "super" | "sub" | undefined =
          vertAlign === "superscript" ? "super" : vertAlign === "subscript" ? "sub" : undefined;

        const rFonts = getFirstDirect(rPr, "rFonts");
        const rawFont =
          (rFonts ? getAttr(rFonts, "ascii") || getAttr(rFonts, "hAnsi") : "") ||
          rStyle.fontFamily ||
          styleDef.fontFamily ||
          defaultFontFamily;

        const colorEl = getFirstDirect(rPr, "color");
        const rawCol = colorEl ? getAttr(colorEl, "val") : "";
        const colorHex =
          rawCol && rawCol !== "auto"
            ? `#${rawCol.replace(/^#/, "")}`
            : rStyle.colorHex || styleDef.colorHex || "#181A20";

        for (const rChild of getDirectElements(child)) {
          const rTag = rChild.localName || (rChild.tagName.includes(":") ? rChild.tagName.split(":")[1] : rChild.tagName);
          if (rTag === "t") {
            const txt = replacePuaSymbols(rChild.textContent || "", rawFont);
            if (txt) {
              runs.push({
                text: txt,
                fontFamily: rawFont,
                fontSizePt,
                bold,
                italic,
                underline,
                strike,
                script,
                colorHex,
              });
            }
          } else if (rTag === "sym") {
            const sFont = getAttr(rChild, "font") || rawFont;
            const sChar = getAttr(rChild, "char");
            const mapped = mapLegacySymbolCode(sChar, sFont);
            if (mapped) {
              runs.push({
                text: mapped,
                fontFamily: defaultFontFamily,
                fontSizePt,
                bold,
                italic: false,
                underline,
                strike,
                script,
                colorHex,
              });
            }
          } else if (rTag === "tab") {
            runs.push({ text: "    ", fontFamily: rawFont, fontSizePt, colorHex });
          } else if (rTag === "br" || rTag === "cr") {
            if (getAttr(rChild, "type") === "page") {
              outBlocks.push({ kind: "pageBreak" });
            } else {
              runs.push({ text: "\n", fontFamily: rawFont, fontSizePt, colorHex });
            }
          } else if (rTag === "drawing" || rTag === "pict") {
            const blip = getTags(rChild, "blip")[0];
            const embedId = blip ? getAttr(blip, "embed") : "";
            const mediaPath = imageRelMap[embedId];
            if (mediaPath) {
              const mediaFile = zip.file(mediaPath);
              if (mediaFile) {
                const uint8 = await mediaFile.async("uint8array");
                const detected = detectRasterImage(uint8);
                if (detected) {
                  const base64 = await mediaFile.async("base64");
                  const extent = getTags(rChild, "extent")[0];
                  const cx = extent ? parseInt(getAttr(extent, "cx"), 10) : NaN;
                  const cy = extent ? parseInt(getAttr(extent, "cy"), 10) : NaN;
                  let widthPt = !Number.isNaN(cx) && cx > 0 ? cx / 12700 : 0;
                  let heightPt = !Number.isNaN(cy) && cy > 0 ? cy / 12700 : 0;
                  if (!widthPt || !heightPt) {
                    const dims = readImageDimensions(uint8) || { width: 320, height: 200 };
                    widthPt = dims.width * 0.75;
                    heightPt = dims.height * 0.75;
                  }
                  outBlocks.push({
                    kind: "image",
                    dataUrl: `data:${detected.mimeType};base64,${base64}`,
                    pdfFormat: detected.pdfFormat,
                    widthPt,
                    heightPt,
                    align: align === "justify" ? "left" : align,
                  });
                }
              }
            }
          }
        }
      }
    };

    await collectRunsFromContainer(p);

    if (runs.length > 0 || bullet) {
      outBlocks.unshift({
        kind: "paragraph",
        align,
        indentPt,
        spaceBeforePt,
        spaceAfterPt,
        lineSpacingMult,
        bullet,
        shadingHex,
        runs: runs.length > 0 ? runs : [{ text: " ", fontSizePt: defaultFontSizePt }],
      });
    }

    return outBlocks;
  };

  for (const child of getDirectElements(body)) {
    const tag = child.localName || (child.tagName.includes(":") ? child.tagName.split(":")[1] : child.tagName);
    if (tag === "p") {
      const pBlocks = await parseParagraphElement(child);
      blocks.push(...pBlocks);
    } else if (tag === "tbl") {
      const grid = getFirstDirect(child, "tblGrid");
      const colWidthsPt = grid
        ? getDirectElements(grid, "gridCol")
            .map((c) => (parseInt(getAttr(c, "w"), 10) || 0) / 20)
            .filter((w) => w > 0)
        : undefined;

      const rows: StyledTableCell[][] = [];
      for (const tr of getDirectElements(child, "tr")) {
        const rowCells: StyledTableCell[] = [];
        for (const tc of getDirectElements(tr, "tc")) {
          const tcPr = getFirstDirect(tc, "tcPr");
          const shd = getFirstDirect(tcPr, "shd");
          const fill = shd ? getAttr(shd, "fill") : "";
          const shadingHex =
            fill && fill !== "auto" && fill.toUpperCase() !== "FFFFFF" ? `#${fill.replace(/^#/, "")}` : undefined;

          const cellRuns: StyledRun[] = [];
          let cellAlign: "left" | "center" | "right" = "left";
          const cellParas = getDirectElements(tc, "p");
          for (let cp = 0; cp < cellParas.length; cp++) {
            const pBlocks = await parseParagraphElement(cellParas[cp], {
              fontSizePt: Math.max(8.5, defaultFontSizePt - 0.5),
            });
            for (const pb of pBlocks) {
              if (pb.kind === "paragraph") {
                if (cp === 0 && (pb.align === "center" || pb.align === "right")) {
                  cellAlign = pb.align;
                }
                if (cellRuns.length > 0) cellRuns.push({ text: "\n" });
                if (pb.bullet) cellRuns.push({ text: `${pb.bullet} ` });
                cellRuns.push(...pb.runs);
              }
            }
          }
          rowCells.push({
            shadingHex,
            align: cellAlign,
            runs: cellRuns,
          });
        }
        if (rowCells.length > 0) rows.push(rowCells);
      }
      if (rows.length > 0) {
        blocks.push({
          kind: "table",
          colWidthsPt: colWidthsPt && colWidthsPt.length > 0 ? colWidthsPt : undefined,
          rows,
        });
      }
    }
  }

  return {
    pageWidthPt,
    pageHeightPt,
    marginsPt,
    defaultFontFamily,
    defaultFontSizePt,
    blocks,
  };
}

export async function docxToPdf(
  file: File,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  if (onProgress) onProgress(0.15);
  const spec = await parseDocxRich(file);
  if (onProgress) onProgress(0.45);
  return renderStyledDocumentToPdf(spec, onProgress);
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Presentation to Plain Text Outline & HTML
// ─────────────────────────────────────────────────────────────────────────────

export async function presentationToText(file: File): Promise<string> {
  const pres = await parsePresentation(file);
  let text = `====================================================\n`;
  text += `${pres.title.toUpperCase()}\n`;
  text += `Total Slides: ${pres.slideCount}\n`;
  text += `====================================================\n\n`;

  for (const slide of pres.slides) {
    text += `----------------------------------------------------\n`;
    text += `SLIDE ${slide.slideNumber}: ${slide.title}\n`;
    text += `----------------------------------------------------\n`;

    if (slide.subtitles.length > 0) {
      text += `Subtitle: ${slide.subtitles.join(" | ")}\n\n`;
    }

    if (slide.bulletPoints.length > 0) {
      for (const b of slide.bulletPoints) {
        text += `  • ${b}\n`;
      }
      text += `\n`;
    }

    if (slide.bodyParagraphs.length > 0) {
      for (const p of slide.bodyParagraphs) {
        text += `${p}\n\n`;
      }
    }

    if (slide.notes) {
      text += `[Speaker Notes]: ${slide.notes}\n\n`;
    }
  }

  return text;
}

export async function presentationToHtml(file: File): Promise<string> {
  const pres = await parsePresentation(file);

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(pres.title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 40px 20px; }
    .container { max-width: 900px; margin: 0 auto; }
    h1 { font-size: 2rem; color: #fff; border-bottom: 2px solid #334155; padding-bottom: 12px; margin-bottom: 30px; }
    .slide-card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 24px; margin-bottom: 24px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    .slide-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 12px; margin-bottom: 16px; }
    .slide-title { font-size: 1.3rem; font-weight: 700; color: #818cf8; margin: 0; }
    .slide-badge { background: #334155; color: #94a3b8; font-size: 0.8rem; font-weight: 600; padding: 4px 10px; border-radius: 9999px; }
    .bullet-list { padding-left: 20px; line-height: 1.7; }
    .bullet-list li { margin-bottom: 8px; }
    .para { line-height: 1.6; color: #cbd5e1; margin-bottom: 12px; }
    .notes { background: #0f172a; border-left: 3px solid #6366f1; padding: 8px 14px; font-size: 0.9rem; color: #94a3b8; font-style: italic; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${escapeHtml(pres.title)}</h1>
`;

  for (const slide of pres.slides) {
    html += `    <div class="slide-card">
      <div class="slide-header">
        <h2 class="slide-title">Slide ${slide.slideNumber}: ${escapeHtml(slide.title)}</h2>
        <span class="slide-badge">Slide ${slide.slideNumber} of ${pres.slideCount}</span>
      </div>\n`;

    if (slide.bulletPoints.length > 0) {
      html += `      <ul class="bullet-list">\n`;
      for (const b of slide.bulletPoints) {
        html += `        <li>${escapeHtml(b)}</li>\n`;
      }
      html += `      </ul>\n`;
    }

    if (slide.bodyParagraphs.length > 0) {
      for (const p of slide.bodyParagraphs) {
        html += `      <p class="para">${escapeHtml(p)}</p>\n`;
      }
    }

    if (slide.notes) {
      html += `      <div class="notes"><strong>Speaker Notes:</strong> ${escapeHtml(slide.notes)}</div>\n`;
    }

    html += `    </div>\n`;
  }

  html += `  </div>
</body>
</html>`;

  return html;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. DOCX to Plain Text & HTML
// ─────────────────────────────────────────────────────────────────────────────

export async function docxToText(file: File): Promise<string> {
  const spec = await parseDocxRich(file);
  const lines: string[] = [];

  for (const block of spec.blocks) {
    if (block.kind === "paragraph") {
      const fullParaText = block.runs.map((r) => r.text).join("").trim();
      if (!fullParaText) continue;
      lines.push(block.bullet ? `${block.bullet} ${fullParaText}` : fullParaText);
    } else if (block.kind === "table") {
      const tableLines = block.rows.map((row) =>
        row.map((cell) => cell.runs.map((r) => r.text).join("").replace(/\s+/g, " ").trim()).join("  |  ")
      );
      if (tableLines.length > 0) lines.push(tableLines.join("\n"));
    }
  }

  return lines.join("\n\n");
}

export async function docxToHtml(file: File): Promise<string> {
  const spec = await parseDocxRich(file);
  const cleanTitle = escapeHtml(file.name.replace(/\.[^/.]+$/, ""));
  const bodyBlocks: string[] = [];

  const renderRunsHtml = (runs: StyledRun[]): string =>
    runs
      .map((r) => {
        let html = escapeHtml(r.text).replace(/\n/g, "<br/>");
        if (!html) return "";
        if (r.bold) html = `<strong>${html}</strong>`;
        if (r.italic) html = `<em>${html}</em>`;
        if (r.underline) html = `<u>${html}</u>`;
        if (r.strike) html = `<s>${html}</s>`;
        if (r.script === "super") html = `<sup>${html}</sup>`;
        if (r.script === "sub") html = `<sub>${html}</sub>`;
        const styles: string[] = [];
        if (r.fontSizePt && Math.abs(r.fontSizePt - (spec.defaultFontSizePt || 11)) > 0.5) {
          styles.push(`font-size:${r.fontSizePt}pt`);
        }
        if (r.colorHex && r.colorHex.toUpperCase() !== "#181A20" && r.colorHex.toUpperCase() !== "#000000") {
          styles.push(`color:${r.colorHex}`);
        }
        return styles.length > 0 ? `<span style="${styles.join(";")}">${html}</span>` : html;
      })
      .join("");

  for (const block of spec.blocks) {
    if (block.kind === "paragraph") {
      const inner = renderRunsHtml(block.runs);
      if (!inner.trim()) continue;
      const alignStyle = block.align && block.align !== "left" ? ` style="text-align:${block.align}"` : "";
      const firstSize = block.runs[0]?.fontSizePt || spec.defaultFontSizePt || 11;
      if (block.bullet) {
        bodyBlocks.push(`<p${alignStyle}>${escapeHtml(block.bullet)} ${inner}</p>`);
      } else if (block.runs[0]?.bold && firstSize >= 18) {
        bodyBlocks.push(`<h2${alignStyle}>${inner}</h2>`);
      } else if (block.runs[0]?.bold && firstSize >= 14.5) {
        bodyBlocks.push(`<h3${alignStyle}>${inner}</h3>`);
      } else {
        bodyBlocks.push(`<p${alignStyle}>${inner}</p>`);
      }
    } else if (block.kind === "table") {
      const rowsHtml = block.rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell) => {
                const bg = cell.shadingHex ? ` style="background:${cell.shadingHex}"` : "";
                return `<td${bg}>${renderRunsHtml(cell.runs)}</td>`;
              })
              .join("")}</tr>`
        )
        .join("\n      ");
      bodyBlocks.push(`<table>\n      ${rowsHtml}\n    </table>`);
    } else if (block.kind === "image") {
      bodyBlocks.push(
        `<p style="text-align:${block.align || "center"}"><img src="${block.dataUrl}" alt="" style="max-width:100%;width:${Math.round(block.widthPt * 1.333)}px;height:auto;"/></p>`
      );
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${cleanTitle}</title>
  <style>
    body { font-family: "${escapeHtml(spec.defaultFontFamily || "Inter")}", Inter, system-ui, sans-serif; background: #EEF1F6; color: #181A20; margin: 0; padding: 40px 20px; line-height: 1.65; }
    article { max-width: 820px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 36px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    td, th { border: 1px solid #CBD5E1; padding: 8px 10px; vertical-align: top; }
  </style>
</head>
<body>
  <article>
    ${bodyBlocks.join("\n    ")}
  </article>
</body>
</html>`;
}

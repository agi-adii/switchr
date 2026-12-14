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
  return text
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

        const textRuns = getTags(p, "t");
        let paraText = "";
        for (let t = 0; t < textRuns.length; t++) {
          paraText += textRuns[t].textContent || "";
        }
        paraText = sanitizeText(paraText);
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
          const tRuns = getTags(cells[c], "t");
          let cellText = "";
          for (let tr = 0; tr < tRuns.length; tr++) {
            cellText += tRuns[tr].textContent || "";
          }
          const cleanedCell = sanitizeText(cellText);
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
        const runs = getTags(fallbackParagraphs[pIdx], "t");
        let text = "";
        for (let r = 0; r < runs.length; r++) {
          text += runs[r].textContent || "";
        }
        text = sanitizeText(text);
        if (text) bodyParagraphs.push(text);
      }
    }

    // Extract embedded slide images (validated by binary magic bytes)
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

        images.push({
          name: mediaPath.split("/").pop() || `image-${picIdx + 1}.${ext}`,
          dataUrl,
          mimeType: detected.mimeType,
          uint8Array: uint8,
          pdfFormat: detected.pdfFormat,
          docxType: detected.docxType,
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
          unit: "mm",
          format: [visual.widthMm, visual.heightMm],
        });

        for (let s = 0; s < visual.slides.length; s++) {
          const slide = visual.slides[s];
          if (s > 0) {
            pdf.addPage([visual.widthMm, visual.heightMm], visual.orientation);
          }

          const renderedDataUrl = await renderVisualSlideToCanvasDataUrl(slide);
          if (renderedDataUrl) {
            pdf.addImage(
              renderedDataUrl,
              "JPEG",
              0,
              0,
              visual.widthMm,
              visual.heightMm,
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
    const splitTitle = pdf.splitTextToSize(slide.title || `Slide ${slide.slideNumber}`, titleMaxWidth);
    pdf.text(splitTitle, 24, 23);

    let currentY = 25 + splitTitle.length * 6;
    if (slide.subtitles && slide.subtitles.length > 0) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.setTextColor(isDark ? 148 : 100, isDark ? 163 : 116, isDark ? 184 : 139);
      for (const sub of slide.subtitles) {
        pdf.text(sub, 24, currentY);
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

        const bullet = sanitizeText(slide.bulletPoints[b]);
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

        const para = sanitizeText(slide.bodyParagraphs[p]);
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
    pdf.text(presentation.title, 20, footerY);

    if (slide.notes) {
      pdf.text(`Notes: ${slide.notes.slice(0, 60)}...`, widthMm / 2, footerY, { align: "center" });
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

    // Embed slide image if present (only DOCX-compatible raster types: png/jpg/gif)
    if (slide.images && slide.images.length > 0) {
      for (const img of slide.images) {
        if (img.uint8Array && img.docxType) {
          try {
            docChildren.push(
              new Paragraph({
                children: [
                  new ImageRun({
                    data: img.uint8Array,
                    transformation: {
                      width: 480,
                      height: 270,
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
// 5. DOCX to PDF Conversion
// ─────────────────────────────────────────────────────────────────────────────

export async function docxToPdf(
  file: File,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  if (onProgress) onProgress(0.15);

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXmlFile = zip.file("word/document.xml");
  if (!docXmlFile) {
    throw new Error("Invalid DOCX file: word/document.xml not found");
  }

  const docXmlText = await docXmlFile.async("text");
  const domParser = new DOMParser();
  const docDoc = domParser.parseFromString(docXmlText, "text/xml");

  if (onProgress) onProgress(0.4);

  const pdf = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;

  let currentY = 25;

  const checkPageBreak = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - margin) {
      pdf.addPage();
      currentY = margin;
    }
  };

  // Document Title Header
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(30, 41, 59);

  const cleanFileName = file.name.replace(/\.[^/.]+$/, "");
  pdf.text(cleanFileName, margin, currentY);
  currentY += 8;

  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.5);
  pdf.line(margin, currentY, pageWidth - margin, currentY);
  currentY += 8;

  const paragraphs = getTags(docDoc, "p");
  const totalParas = paragraphs.length;

  for (let i = 0; i < totalParas; i++) {
    const p = paragraphs[i];

    const pStyleEl = getTags(p, "pStyle")[0];
    const pStyle = pStyleEl ? getAttr(pStyleEl, "val") : "";
    const isHeading1 = pStyle.toLowerCase().includes("heading1") || pStyle.toLowerCase().includes("title");
    const isHeading2 = pStyle.toLowerCase().includes("heading2");
    const isHeading3 = pStyle.toLowerCase().includes("heading3");

    const numPr = getTags(p, "numPr")[0];
    const isBullet = !!numPr;

    const tRuns = getTags(p, "t");
    let fullParaText = "";
    for (let t = 0; t < tRuns.length; t++) {
      fullParaText += tRuns[t].textContent || "";
    }
    fullParaText = fullParaText.trim();
    if (!fullParaText) continue;

    if (isHeading1) {
      checkPageBreak(16);
      currentY += 4;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(15);
      pdf.setTextColor(15, 23, 42);
      const lines = pdf.splitTextToSize(fullParaText, contentWidth);
      pdf.text(lines, margin, currentY);
      currentY += lines.length * 6.5 + 4;
    } else if (isHeading2) {
      checkPageBreak(14);
      currentY += 3;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(13);
      pdf.setTextColor(30, 41, 59);
      const lines = pdf.splitTextToSize(fullParaText, contentWidth);
      pdf.text(lines, margin, currentY);
      currentY += lines.length * 5.8 + 3;
    } else if (isHeading3) {
      checkPageBreak(12);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(51, 65, 85);
      const lines = pdf.splitTextToSize(fullParaText, contentWidth);
      pdf.text(lines, margin, currentY);
      currentY += lines.length * 5.2 + 2;
    } else if (isBullet) {
      checkPageBreak(10);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10.5);
      pdf.setTextColor(51, 65, 85);

      pdf.setFillColor(99, 102, 241);
      pdf.circle(margin + 2, currentY - 1, 0.8, "F");

      const lines = pdf.splitTextToSize(fullParaText, contentWidth - 8);
      pdf.text(lines, margin + 6, currentY);
      currentY += lines.length * 5.0 + 2.5;
    } else {
      checkPageBreak(10);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(71, 85, 105);
      const lines = pdf.splitTextToSize(fullParaText, contentWidth);
      pdf.text(lines, margin, currentY);
      currentY += lines.length * 4.8 + 3;
    }

    if (onProgress) {
      onProgress(0.4 + (0.55 * (i + 1)) / totalParas);
    }
  }

  if (onProgress) onProgress(1.0);
  return pdf.output("blob");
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
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXmlFile = zip.file("word/document.xml");
  if (!docXmlFile) {
    throw new Error("Invalid DOCX file: word/document.xml not found");
  }
  const docXmlText = await docXmlFile.async("text");
  const domParser = new DOMParser();
  const docDoc = domParser.parseFromString(docXmlText, "text/xml");

  const paragraphs = getTags(docDoc, "p");
  const lines: string[] = [];

  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    const isBullet = !!getTags(p, "numPr")[0];
    const tRuns = getTags(p, "t");
    let fullParaText = "";
    for (let t = 0; t < tRuns.length; t++) {
      fullParaText += tRuns[t].textContent || "";
    }
    fullParaText = fullParaText.trim();
    if (!fullParaText) continue;
    lines.push(isBullet ? `• ${fullParaText}` : fullParaText);
  }

  return lines.join("\n\n");
}

export async function docxToHtml(file: File): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXmlFile = zip.file("word/document.xml");
  if (!docXmlFile) {
    throw new Error("Invalid DOCX file: word/document.xml not found");
  }
  const docXmlText = await docXmlFile.async("text");
  const domParser = new DOMParser();
  const docDoc = domParser.parseFromString(docXmlText, "text/xml");

  const cleanTitle = escapeHtml(file.name.replace(/\.[^/.]+$/, ""));
  const bodyBlocks: string[] = [];
  const paragraphs = getTags(docDoc, "p");

  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    const pStyleEl = getTags(p, "pStyle")[0];
    const pStyle = (pStyleEl ? getAttr(pStyleEl, "val") : "").toLowerCase();
    const isBullet = !!getTags(p, "numPr")[0];
    const tRuns = getTags(p, "t");
    let text = "";
    for (let t = 0; t < tRuns.length; t++) {
      text += tRuns[t].textContent || "";
    }
    text = text.trim();
    if (!text) continue;

    if (pStyle.includes("heading1") || pStyle.includes("title")) {
      bodyBlocks.push(`<h2>${escapeHtml(text)}</h2>`);
    } else if (pStyle.includes("heading2")) {
      bodyBlocks.push(`<h3>${escapeHtml(text)}</h3>`);
    } else if (isBullet) {
      bodyBlocks.push(`<li>${escapeHtml(text)}</li>`);
    } else {
      bodyBlocks.push(`<p>${escapeHtml(text)}</p>`);
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${cleanTitle}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; background: #EEF1F6; color: #181A20; margin: 0; padding: 40px 20px; line-height: 1.65; }
    article { max-width: 820px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 36px; }
    h1 { margin-top: 0; border-bottom: 1px solid #E2E8F0; padding-bottom: 12px; }
  </style>
</head>
<body>
  <article>
    <h1>${cleanTitle}</h1>
    ${bodyBlocks.join("\n    ")}
  </article>
</body>
</html>`;
}

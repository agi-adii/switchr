import jsPDF from "jspdf";
import { getPdfJs } from "@/lib/pdfjs";
import { renderStyledDocumentToPdf } from "./unicode-pdf-renderer";

// Note on jsPDF addImage(..., "FAST"): this is lossless Flate (zip) compression of the
// embedded pixel stream. It never changes pixels; "NONE" stores raw RGB and made a
// 2-page PDF balloon to ~11 MB. JPEG data is embedded as-is either way.

export interface ImagesToPdfOptions {
  orientation?: "portrait" | "landscape" | "auto";
  pageSize?: "original" | "a4";
  margin?: number;
  quality?: number;
}

export async function imagesToPdf(
  files: File[],
  options: ImagesToPdfOptions = {},
  onProgress?: (p: number) => void
): Promise<Blob> {
  if (files.length === 0) throw new Error("No images provided for PDF generation");

  const margin = options.margin ?? 10;
  let pdf: jsPDF | null = null;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    const rawExt = file.name.split(".").pop()?.toLowerCase() || "";
    const isHeic =
      rawExt === "heic" ||
      rawExt === "heif" ||
      file.type === "image/heic" ||
      file.type === "image/heif";

    let imageBlob: Blob = file;
    if (isHeic) {
      if (onProgress) onProgress((i + 0.3) / files.length);
      try {
        const heic2anyModule = await import("heic2any");
        const heic2any = heic2anyModule.default || heic2anyModule;
        const converted = await heic2any({
          blob: file,
          toType: options.quality === undefined ? "image/png" : "image/jpeg",
          quality: options.quality ?? 1.0,
        });
        imageBlob = Array.isArray(converted) ? converted[0] : converted;
      } catch (heicErr) {
        console.error("HEIC decoding error:", heicErr);
        throw new Error(
          `Failed to decode HEIC file "${file.name}". Please ensure it is a valid HEIC/HEIF photo.`
        );
      }
    }

    const isSourceJpeg =
      rawExt === "jpg" || rawExt === "jpeg" || file.type === "image/jpeg";
    let rawJpegDataUrl: string | null = null;
    if (isSourceJpeg && options.quality === undefined && typeof FileReader !== "undefined") {
      try {
        rawJpegDataUrl = await new Promise<string>((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(String(reader.result));
          reader.onerror = () => rej(new Error("Failed to read JPEG data"));
          reader.readAsDataURL(file);
        });
      } catch {
        rawJpegDataUrl = null;
      }
    }

    await new Promise<void>((resolve, reject) => {
      const objectUrl = URL.createObjectURL(imageBlob);
      const img = new Image();

      img.onload = () => {
        try {
          const natW = img.naturalWidth || 1200;
          const natH = img.naturalHeight || 900;

          const useOriginalPageSize =
            options.pageSize === "original" &&
            (!options.orientation || options.orientation === "auto");

          let x = 0;
          let y = 0;
          let renderWidth = 0;
          let renderHeight = 0;

          if (useOriginalPageSize) {
            // Exact 1:1 image dimensions in PDF points (96 CSS px = 72 pt => 0.75 pt/px)
            const widthPt = Math.max(72, Math.round(natW * 0.75 * 100) / 100);
            const heightPt = Math.max(72, Math.round(natH * 0.75 * 100) / 100);
            const pageOrientation = widthPt >= heightPt ? "landscape" : "portrait";

            if (!pdf) {
              pdf = new jsPDF({
                orientation: pageOrientation,
                unit: "pt",
                format: [widthPt, heightPt],
              });
            } else {
              pdf.addPage([widthPt, heightPt], pageOrientation);
            }

            renderWidth = widthPt;
            renderHeight = heightPt;
          } else {
            let pageOrientation = options.orientation;
            if (!pageOrientation || pageOrientation === "auto") {
              pageOrientation = natW > natH ? "landscape" : "portrait";
            }

            if (!pdf) {
              pdf = new jsPDF({
                orientation: pageOrientation,
                unit: "mm",
                format: "a4",
              });
            } else {
              pdf.addPage("a4", pageOrientation);
            }

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const availWidth = pageWidth - margin * 2;
            const availHeight = pageHeight - margin * 2;

            const imgRatio = natW / natH;
            renderWidth = availWidth;
            renderHeight = availWidth / imgRatio;

            if (renderHeight > availHeight) {
              renderHeight = availHeight;
              renderWidth = availHeight * imgRatio;
            }

            x = margin + (availWidth - renderWidth) / 2;
            y = margin + (availHeight - renderHeight) / 2;
          }

          // Embed original JPEG bytes directly when uncompressed mode is active (zero re-encoding loss)
          let embeddedOriginalJpeg = false;
          if (rawJpegDataUrl) {
            try {
              pdf.addImage(
                rawJpegDataUrl,
                "JPEG",
                x,
                y,
                renderWidth,
                renderHeight,
                undefined,
                "FAST"
              );
              embeddedOriginalJpeg = true;
            } catch {
              embeddedOriginalJpeg = false;
            }
          }

          if (!embeddedOriginalJpeg) {
            // Rasterize onto a clean white-backed full-resolution canvas so SVG, transparent PNG/WebP, AVIF, BMP, and GIF never render black backgrounds
            const isVectorSvg = rawExt === "svg" || file.type === "image/svg+xml";
            const minVectorDim = 1600;
            const scaleUp =
              isVectorSvg && Math.max(natW, natH) < minVectorDim
                ? minVectorDim / Math.max(natW, natH)
                : 1;
            const canvasW = Math.max(1, Math.round(natW * scaleUp));
            const canvasH = Math.max(1, Math.round(natH * scaleUp));

            const canvas = document.createElement("canvas");
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              throw new Error("Could not acquire 2D canvas context for PDF image placement");
            }

            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, canvasW, canvasH);
            ctx.drawImage(img, 0, 0, canvasW, canvasH);

            const useLosslessPng = options.quality === undefined || options.quality >= 1;
            const dataUrl = useLosslessPng
              ? canvas.toDataURL("image/png")
              : canvas.toDataURL("image/jpeg", options.quality);

            pdf.addImage(
              dataUrl,
              useLosslessPng ? "PNG" : "JPEG",
              x,
              y,
              renderWidth,
              renderHeight,
              undefined,
              "FAST"
            );

            canvas.width = 0;
            canvas.height = 0;
          }
          URL.revokeObjectURL(objectUrl);

          if (onProgress) onProgress((i + 1) / files.length);
          resolve();
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`Failed to load image: ${file.name}`));
      };

      img.src = objectUrl;
    });
  }

  if (!pdf) throw new Error("Failed to compile images into PDF");
  return (pdf as jsPDF).output("blob");
}

export async function textToPdf(text: string, title = "Document"): Promise<Blob> {
  const paragraphs = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  return renderStyledDocumentToPdf({
    pageWidthPt: 595.28,
    pageHeightPt: 841.89,
    marginsPt: { top: 48, right: 48, bottom: 48, left: 48 },
    defaultFontFamily: "Inter",
    defaultFontSizePt: 10.5,
    blocks: [
      ...(title
        ? [
            {
              kind: "paragraph" as const,
              spaceAfterPt: 10,
              borderBottomHex: "#E2E8F0",
              runs: [{ text: title, fontSizePt: 16, bold: true, colorHex: "#0F172A" }],
            },
          ]
        : []),
      ...paragraphs.map((line) => ({
        kind: "paragraph" as const,
        spaceAfterPt: line.trim() ? 3 : 6,
        lineSpacingMult: 1.35,
        runs: [{ text: line || " ", fontSizePt: 10.5, colorHex: "#181A20" }],
      })),
    ],
  });
}

export interface PdfToImageOptions {
  format?: "png" | "jpeg" | "webp";
  quality?: number; // 0.1 to 1.0 (applies to jpeg/webp)
  scale?: number; // 1 = 72 DPI, 1.5 = 108 DPI, 2 = 144 DPI
  pageNumbers?: number[]; // Optional list of 1-indexed page numbers to convert
}

export interface ConvertedPdfPage {
  pageNumber: number;
  blob: Blob;
  width: number;
  height: number;
}

export async function pdfToImages(
  file: File,
  options: PdfToImageOptions = {},
  onProgress?: (progress: number, currentPage: number, totalPages: number) => void
): Promise<ConvertedPdfPage[]> {
  const { format = "png", quality = 1.0, scale = 2.0, pageNumbers } = options;
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;

  const targetPages =
    pageNumbers && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

  const results: ConvertedPdfPage[] = [];
  const mimeType = format === "png" ? "image/png" : format === "webp" ? "image/webp" : "image/jpeg";

  for (let i = 0; i < targetPages.length; i++) {
    const pageNum = targetPages[i];
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize 2D canvas context for PDF rendering");

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    // Render with white background so transparent PDFs don't look black in JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
    }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error(`Failed to convert page ${pageNum} to image blob`));
        },
        mimeType,
        quality
      );
    });

    results.push({
      pageNumber: pageNum,
      blob,
      width: canvas.width,
      height: canvas.height,
    });

    canvas.width = 0;
    canvas.height = 0;

    if (onProgress) {
      onProgress((i + 1) / targetPages.length, i + 1, targetPages.length);
    }
  }

  return results;
}

export async function createImagesZip(
  pages: ConvertedPdfPage[],
  baseName = "document",
  format: "png" | "jpeg" | "webp" = "png"
): Promise<Blob> {
  const JSZipModule = await import("jszip");
  const JSZip = JSZipModule.default || JSZipModule;
  const zip = new JSZip();
  const ext = format === "jpeg" ? "jpg" : format;
  const cleanName = baseName.replace(/\.[^/.]+$/, "");

  pages.forEach((page) => {
    const filename = `${cleanName}-page-${page.pageNumber}.${ext}`;
    zip.file(filename, page.blob);
  });

  return await zip.generateAsync({ type: "blob" });
}

export async function compressPdf(
  file: File,
  quality = 0.7,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;

  if (totalPages === 0) {
    throw new Error("The PDF document contains no pages.");
  }

  let pdf: jsPDF | null = null;
  const renderScale = quality < 0.6 ? 1.2 : 1.5;

  for (let i = 1; i <= totalPages; i++) {
    const page = await pdfDoc.getPage(i);
    const unscaledViewport = page.getViewport({ scale: 1.0 });
    const ptWidth = unscaledViewport.width;
    const ptHeight = unscaledViewport.height;
    const orientation: "l" | "p" = ptWidth > ptHeight ? "l" : "p";

    const renderViewport = page.getViewport({ scale: renderScale });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context initialization failed");

    canvas.width = Math.floor(renderViewport.width);
    canvas.height = Math.floor(renderViewport.height);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: renderViewport,
    }).promise;

    const imgData = canvas.toDataURL("image/jpeg", quality);

    if (i === 1) {
      pdf = new jsPDF({
        orientation,
        unit: "pt",
        format: [ptWidth, ptHeight],
      });
      pdf.addImage(imgData, "JPEG", 0, 0, ptWidth, ptHeight);
    } else if (pdf) {
      pdf.addPage([ptWidth, ptHeight], orientation);
      pdf.addImage(imgData, "JPEG", 0, 0, ptWidth, ptHeight);
    }

    canvas.width = 0;
    canvas.height = 0;

    if (onProgress) onProgress((i / totalPages));
  }

  if (!pdf) throw new Error("Failed to compress PDF document.");

  return pdf.output("blob");
}

export async function extractTextFromPdf(
  file: File,
  onProgress?: (progress: number) => void
): Promise<string> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  let pdfDoc;
  try {
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    pdfDoc = await loadingTask.promise;
  } catch (err: any) {
    if (
      err?.name === "PasswordException" ||
      err?.code === 1 ||
      (err?.message && err.message.toLowerCase().includes("password"))
    ) {
      throw err; // explainError() points people to the Unlock PDF tool
    }
    throw new Error("Could not read PDF document. Please verify it is a valid PDF file.");
  }

  const totalPages = pdfDoc.numPages;
  const pageBlocks: string[] = [];
  let foundText = false;

  for (let p = 1; p <= totalPages; p++) {
    const page = await pdfDoc.getPage(p);
    const textContent = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = "";
    let lastY: number | null = null;

    for (const rawItem of textContent.items as any[]) {
      if (typeof rawItem?.str !== "string") continue;
      const y = Array.isArray(rawItem.transform) ? Number(rawItem.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4 && currentLine.trim()) {
        lines.push(currentLine.trim());
        currentLine = "";
      }
      currentLine += (currentLine && !currentLine.endsWith(" ") && rawItem.str ? " " : "") + rawItem.str;
      if (rawItem.hasEOL) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = "";
        lastY = null;
      } else if (y !== null) {
        lastY = y;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    const pageText = lines.join("\n").trim();
    if (pageText) foundText = true;
    if (totalPages > 1) {
      pageBlocks.push(`--- Page ${p} ---\n${pageText || "(No selectable text on this page)"}`);
    } else if (pageText) {
      pageBlocks.push(pageText);
    }

    if (onProgress) onProgress(p / totalPages);
  }

  // Empty means there is nothing to copy out, which is typical for scans.
  return foundText ? pageBlocks.join("\n\n").trim() : "";
}

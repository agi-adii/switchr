import jsPDF from "jspdf";
import { normalizeForJsPdfWinAnsi, replacePuaSymbols } from "./unicode-symbols";

// ─────────────────────────────────────────────────────────────────────────────
// High-DPI Unicode Document Paginator & Renderer (DOCX -> PDF, HTML -> PDF, TXT -> PDF)
// ─────────────────────────────────────────────────────────────────────────────

export interface StyledRun {
  text: string;
  fontFamily?: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  script?: "super" | "sub";
  colorHex?: string;
}

export interface StyledParagraphBlock {
  kind: "paragraph";
  align?: "left" | "center" | "right" | "justify";
  indentPt?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  lineSpacingMult?: number;
  bullet?: string;
  shadingHex?: string;
  borderBottomHex?: string;
  runs: StyledRun[];
}

export interface StyledTableCell {
  shadingHex?: string;
  borderColorHex?: string;
  align?: "left" | "center" | "right";
  bold?: boolean;
  runs: StyledRun[];
}

export interface StyledTableBlock {
  kind: "table";
  colWidthsPt?: number[];
  rows: StyledTableCell[][];
}

export interface StyledImageBlock {
  kind: "image";
  dataUrl: string;
  pdfFormat: "PNG" | "JPEG" | "WEBP" | null;
  widthPt: number;
  heightPt: number;
  align?: "left" | "center" | "right";
}

export interface StyledHrBlock {
  kind: "hr";
}

export interface StyledPageBreakBlock {
  kind: "pageBreak";
}

export type StyledDocBlock =
  | StyledParagraphBlock
  | StyledTableBlock
  | StyledImageBlock
  | StyledHrBlock
  | StyledPageBreakBlock;

export interface StyledDocumentSpec {
  pageWidthPt: number;
  pageHeightPt: number;
  marginsPt: { top: number; right: number; bottom: number; left: number };
  defaultFontFamily?: string;
  defaultFontSizePt?: number;
  blocks: StyledDocBlock[];
}

const UNICODE_FALLBACK_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';

function hexToRgb(hex: string): [number, number, number] {
  const c = (hex || "#1E293B").replace(/^#/, "").trim();
  if (c.length === 3) {
    return [
      parseInt(c[0] + c[0], 16) || 0,
      parseInt(c[1] + c[1], 16) || 0,
      parseInt(c[2] + c[2], 16) || 0,
    ];
  }
  return [
    parseInt(c.slice(0, 2), 16) || 0,
    parseInt(c.slice(2, 4), 16) || 0,
    parseInt(c.slice(4, 6), 16) || 0,
  ];
}

function loadBrowserImage(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

interface MeasuredSeg {
  text: string;
  font: string;
  fontSizePx: number;
  baseFontSizePx: number;
  color: string;
  underline: boolean;
  strike: boolean;
  script?: "super" | "sub";
  width: number;
}

interface MeasuredLine {
  segs: MeasuredSeg[];
  width: number;
  heightPx: number;
  maxFontPx: number;
  align: "left" | "center" | "right" | "justify";
  indentPx: number;
  shadingHex?: string;
}

function buildFontCss(
  run: StyledRun,
  defaultFamily: string,
  defaultSizePt: number,
  scale: number
): { font: string; fontSizePx: number; baseFontSizePx: number } {
  const basePt = run.fontSizePt || defaultSizePt;
  const effectivePt = run.script ? basePt * 0.65 : basePt;
  const fontSizePx = Math.max(7 * scale, effectivePt * scale);
  const baseFontSizePx = Math.max(7 * scale, basePt * scale);
  const fam = run.fontFamily ? `"${run.fontFamily}", ${UNICODE_FALLBACK_STACK}` : `${defaultFamily}, ${UNICODE_FALLBACK_STACK}`;
  const font = `${run.italic ? "italic " : ""}${run.bold ? "700 " : "400 "}${fontSizePx.toFixed(1)}px ${fam}`;
  return { font, fontSizePx, baseFontSizePx };
}

function wrapRunsCanvas(
  ctx: CanvasRenderingContext2D,
  runs: StyledRun[],
  maxWidthPx: number,
  align: "left" | "center" | "right" | "justify",
  indentPx: number,
  lineSpacingMult: number,
  defaultFamily: string,
  defaultSizePt: number,
  scale: number,
  bullet?: string,
  shadingHex?: string
): MeasuredLine[] {
  const lines: MeasuredLine[] = [];
  const availW = Math.max(30 * scale, maxWidthPx - indentPx);

  const tokens: Array<{
    text: string;
    font: string;
    fontSizePx: number;
    baseFontSizePx: number;
    color: string;
    underline: boolean;
    strike: boolean;
    script?: "super" | "sub";
    isBreak?: boolean;
  }> = [];

  if (bullet) {
    const first = runs[0] || { text: "" };
    const { font, fontSizePx, baseFontSizePx } = buildFontCss(
      { ...first, script: undefined, underline: false, strike: false },
      defaultFamily,
      defaultSizePt,
      scale
    );
    tokens.push({
      text: `${replacePuaSymbols(bullet)} `,
      font,
      fontSizePx,
      baseFontSizePx,
      color: first.colorHex || "#181A20",
      underline: false,
      strike: false,
    });
  }

  for (const run of runs) {
    const cleaned = replacePuaSymbols(run.text || "");
    if (!cleaned) continue;
    const { font, fontSizePx, baseFontSizePx } = buildFontCss(
      run,
      defaultFamily,
      defaultSizePt,
      scale
    );
    const subLines = cleaned.split(/\r?\n/);
    for (let sl = 0; sl < subLines.length; sl++) {
      if (sl > 0) {
        tokens.push({
          text: "",
          font,
          fontSizePx,
          baseFontSizePx,
          color: run.colorHex || "#181A20",
          underline: false,
          strike: false,
          isBreak: true,
        });
      }
      const parts = subLines[sl].split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        tokens.push({
          text: part,
          font,
          fontSizePx,
          baseFontSizePx,
          color: run.colorHex || "#181A20",
          underline: Boolean(run.underline),
          strike: Boolean(run.strike),
          script: run.script,
        });
      }
    }
  }

  if (tokens.length === 0) {
    const h = defaultSizePt * scale * lineSpacingMult;
    return [
      {
        segs: [],
        width: 0,
        heightPx: h,
        maxFontPx: defaultSizePt * scale,
        align,
        indentPx,
        shadingHex,
      },
    ];
  }

  let curSegs: MeasuredSeg[] = [];
  let curW = 0;
  let curMaxFont = defaultSizePt * scale;

  const flush = () => {
    lines.push({
      segs: curSegs,
      width: curW,
      heightPx: curMaxFont * lineSpacingMult,
      maxFontPx: curMaxFont,
      align,
      indentPx,
      shadingHex,
    });
    curSegs = [];
    curW = 0;
    curMaxFont = defaultSizePt * scale;
  };

  for (const tok of tokens) {
    if (tok.isBreak) {
      flush();
      continue;
    }
    ctx.font = tok.font;
    let w = ctx.measureText(tok.text).width;

    // Character-wrap single super-long tokens (URLs, hashes) that exceed availW
    if (w > availW && tok.text.trim().length > 1) {
      if (curSegs.length > 0) flush();
      let chunk = "";
      for (const ch of tok.text) {
        const testW = ctx.measureText(chunk + ch).width;
        if (chunk && testW > availW) {
          const cw = ctx.measureText(chunk).width;
          curSegs.push({
            text: chunk,
            font: tok.font,
            fontSizePx: tok.fontSizePx,
            baseFontSizePx: tok.baseFontSizePx,
            color: tok.color,
            underline: tok.underline,
            strike: tok.strike,
            script: tok.script,
            width: cw,
          });
          curW = cw;
          curMaxFont = Math.max(curMaxFont, tok.baseFontSizePx);
          flush();
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      if (chunk) {
        w = ctx.measureText(chunk).width;
        curSegs.push({
          text: chunk,
          font: tok.font,
          fontSizePx: tok.fontSizePx,
          baseFontSizePx: tok.baseFontSizePx,
          color: tok.color,
          underline: tok.underline,
          strike: tok.strike,
          script: tok.script,
          width: w,
        });
        curW += w;
        curMaxFont = Math.max(curMaxFont, tok.baseFontSizePx);
      }
      continue;
    }

    if (curSegs.length > 0 && curW + w > availW && tok.text.trim() !== "") {
      flush();
    }
    if (curSegs.length === 0 && tok.text.trim() === "") continue;

    curSegs.push({
      text: tok.text,
      font: tok.font,
      fontSizePx: tok.fontSizePx,
      baseFontSizePx: tok.baseFontSizePx,
      color: tok.color,
      underline: tok.underline,
      strike: tok.strike,
      script: tok.script,
      width: w,
    });
    curW += w;
    if (tok.baseFontSizePx > curMaxFont) curMaxFont = tok.baseFontSizePx;
  }

  if (curSegs.length > 0) flush();
  return lines;
}

function drawMeasuredLine(
  ctx: CanvasRenderingContext2D,
  line: MeasuredLine,
  contentX: number,
  y: number,
  contentW: number
) {
  if (line.shadingHex) {
    ctx.fillStyle = line.shadingHex;
    ctx.fillRect(contentX + line.indentPx - 4, y, contentW - line.indentPx + 8, line.heightPx);
  }
  if (line.segs.length === 0) return;

  let x = contentX + line.indentPx;
  if (line.align === "center") {
    x = contentX + line.indentPx + Math.max(0, (contentW - line.indentPx - line.width) / 2);
  } else if (line.align === "right") {
    x = contentX + Math.max(line.indentPx, contentW - line.width);
  }

  ctx.textBaseline = "top";
  for (const seg of line.segs) {
    ctx.font = seg.font;
    ctx.fillStyle = seg.color;
    let yOff = (line.maxFontPx - seg.baseFontSizePx) * 0.8;
    if (seg.script === "super") {
      yOff -= seg.baseFontSizePx * 0.12;
    } else if (seg.script === "sub") {
      yOff += seg.baseFontSizePx * 0.38;
    }
    ctx.fillText(seg.text, x, y + yOff);

    if (seg.underline) {
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = Math.max(1, seg.fontSizePx * 0.06);
      ctx.beginPath();
      ctx.moveTo(x, y + yOff + seg.fontSizePx * 1.06);
      ctx.lineTo(x + seg.width, y + yOff + seg.fontSizePx * 1.06);
      ctx.stroke();
    }
    if (seg.strike) {
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = Math.max(1, seg.fontSizePx * 0.06);
      ctx.beginPath();
      ctx.moveTo(x, y + yOff + seg.fontSizePx * 0.56);
      ctx.lineTo(x + seg.width, y + yOff + seg.fontSizePx * 0.56);
      ctx.stroke();
    }
    x += seg.width;
  }
}

/**
 * Renders a StyledDocumentSpec into a PDF Blob:
 * - In Browser: renders high-DPI Unicode HTML5 Canvas pages (100% support for ₹, €, •, ✓, →, ≤, ≥, math, Hindi, CJK, emojis & exact font sizes)
 * - In Headless/Node: renders vector jsPDF pages with exact point sizes, tables, colors & WinAnsi symbol normalization.
 */
export async function renderStyledDocumentToPdf(
  spec: StyledDocumentSpec,
  onProgress?: (p: number) => void
): Promise<Blob> {
  const pageW = Math.max(144, Math.min(2000, spec.pageWidthPt || 595.28));
  const pageH = Math.max(144, Math.min(2000, spec.pageHeightPt || 841.89));
  const orientation: "landscape" | "portrait" = pageW > pageH ? "landscape" : "portrait";
  const margins = spec.marginsPt || { top: 54, right: 54, bottom: 54, left: 54 };
  const defaultFamily = spec.defaultFontFamily || "Inter";
  const defaultSizePt = spec.defaultFontSizePt || 11;

  const canUseCanvas =
    typeof document !== "undefined" &&
    typeof document.createElement === "function" &&
    Boolean(document.createElement("canvas").getContext?.("2d"));

  if (canUseCanvas) {
    const scale = 2.2; // Crisp ~160-220 DPI render
    const canvasW = Math.round(pageW * scale);
    const canvasH = Math.round(pageH * scale);
    const contentX = margins.left * scale;
    const contentW = Math.max(72 * scale, (pageW - margins.left - margins.right) * scale);
    const topY = margins.top * scale;
    const bottomLimitY = (pageH - margins.bottom) * scale;

    const pdf = new jsPDF({
      orientation,
      unit: "pt",
      format: [pageW, pageH],
    });

    const createPageCanvas = () => {
      const c = document.createElement("canvas");
      c.width = canvasW;
      c.height = canvasH;
      const cctx = c.getContext("2d")!;
      cctx.fillStyle = "#FFFFFF";
      cctx.fillRect(0, 0, canvasW, canvasH);
      return { canvas: c, ctx: cctx };
    };

    let pageIndex = 0;
    let { canvas, ctx } = createPageCanvas();
    let curY = topY;

    const flushPage = () => {
      if (pageIndex > 0) {
        pdf.addPage([pageW, pageH], orientation);
      }
      const imgData = canvas.toDataURL("image/jpeg", 0.94);
      pdf.addImage(imgData, "JPEG", 0, 0, pageW, pageH, undefined, "FAST");
      canvas.width = 0;
      canvas.height = 0;
      pageIndex++;
    };

    const startNewPage = () => {
      flushPage();
      ({ canvas, ctx } = createPageCanvas());
      curY = topY;
    };

    const totalBlocks = spec.blocks.length || 1;

    for (let bIdx = 0; bIdx < spec.blocks.length; bIdx++) {
      const block = spec.blocks[bIdx];

      if (block.kind === "pageBreak") {
        startNewPage();
        continue;
      }

      if (block.kind === "hr") {
        if (curY + 14 * scale > bottomLimitY) startNewPage();
        curY += 6 * scale;
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = Math.max(1, 0.75 * scale);
        ctx.beginPath();
        ctx.moveTo(contentX, curY);
        ctx.lineTo(contentX + contentW, curY);
        ctx.stroke();
        curY += 8 * scale;
        continue;
      }

      if (block.kind === "paragraph") {
        const spaceBeforePx = (block.spaceBeforePt || 0) * scale;
        const spaceAfterPx = (block.spaceAfterPt ?? 4) * scale;
        const indentPx = (block.indentPt || 0) * scale;
        const lineSpacing = block.lineSpacingMult || 1.3;

        const lines = wrapRunsCanvas(
          ctx,
          block.runs,
          contentW,
          block.align || "left",
          indentPx,
          lineSpacing,
          defaultFamily,
          defaultSizePt,
          scale,
          block.bullet,
          block.shadingHex
        );

        if (curY > topY) curY += spaceBeforePx;

        for (const line of lines) {
          if (curY + line.heightPx > bottomLimitY && curY > topY) {
            startNewPage();
          }
          drawMeasuredLine(ctx, line, contentX, curY, contentW);
          curY += line.heightPx;
        }

        if (block.borderBottomHex) {
          curY += 3 * scale;
          ctx.strokeStyle = block.borderBottomHex;
          ctx.lineWidth = Math.max(1, 0.8 * scale);
          ctx.beginPath();
          ctx.moveTo(contentX, curY);
          ctx.lineTo(contentX + contentW, curY);
          ctx.stroke();
          curY += 3 * scale;
        }

        curY += spaceAfterPx;
      } else if (block.kind === "image") {
        const img = await loadBrowserImage(block.dataUrl);
        if (img) {
          let drawW = block.widthPt * scale;
          let drawH = block.heightPt * scale;
          if (drawW > contentW) {
            const ratio = contentW / drawW;
            drawW = contentW;
            drawH *= ratio;
          }
          const maxPageImgH = (bottomLimitY - topY) * 0.9;
          if (drawH > maxPageImgH) {
            const ratio = maxPageImgH / drawH;
            drawH = maxPageImgH;
            drawW *= ratio;
          }
          if (curY + drawH > bottomLimitY && curY > topY) {
            startNewPage();
          }
          let drawX = contentX;
          if (block.align === "center") drawX = contentX + (contentW - drawW) / 2;
          else if (block.align === "right") drawX = contentX + contentW - drawW;

          ctx.drawImage(img, drawX, curY, drawW, drawH);
          curY += drawH + 8 * scale;
        }
      } else if (block.kind === "table" && block.rows.length > 0) {
        const numCols = Math.max(...block.rows.map((r) => r.length), 1);
        let colWidthsPx: number[];
        if (block.colWidthsPt && block.colWidthsPt.length === numCols) {
          const sumPt = block.colWidthsPt.reduce((a, b) => a + b, 0) || 1;
          colWidthsPx = block.colWidthsPt.map((w) => (w / sumPt) * contentW);
        } else {
          colWidthsPx = Array.from({ length: numCols }, () => contentW / numCols);
        }

        const cellPadPx = 6 * scale;
        curY += 4 * scale;

        for (const row of block.rows) {
          const cellLinesList: MeasuredLine[][] = [];
          let rowHeightPx = 20 * scale;

          for (let c = 0; c < numCols; c++) {
            const cell = row[c] || { runs: [] };
            const cw = colWidthsPx[c];
            const cLines = wrapRunsCanvas(
              ctx,
              cell.runs,
              Math.max(20 * scale, cw - cellPadPx * 2),
              cell.align || "left",
              0,
              1.25,
              defaultFamily,
              defaultSizePt - 0.5,
              scale
            );
            cellLinesList.push(cLines);
            const cellH = cLines.reduce((acc, l) => acc + l.heightPx, 0) + cellPadPx * 1.6;
            if (cellH > rowHeightPx) rowHeightPx = cellH;
          }

          if (curY + rowHeightPx > bottomLimitY && curY > topY) {
            startNewPage();
          }

          let colX = contentX;
          for (let c = 0; c < numCols; c++) {
            const cell = row[c] || { runs: [] };
            const cw = colWidthsPx[c];
            if (cell.shadingHex) {
              ctx.fillStyle = cell.shadingHex;
              ctx.fillRect(colX, curY, cw, rowHeightPx);
            }
            ctx.strokeStyle = cell.borderColorHex || "#CBD5E1";
            ctx.lineWidth = Math.max(1, 0.6 * scale);
            ctx.strokeRect(colX, curY, cw, rowHeightPx);

            let lineY = curY + cellPadPx * 0.8;
            for (const line of cellLinesList[c]) {
              drawMeasuredLine(ctx, line, colX + cellPadPx, lineY, cw - cellPadPx * 2);
              lineY += line.heightPx;
            }
            colX += cw;
          }
          curY += rowHeightPx;
        }
        curY += 8 * scale;
      }

      if (onProgress && bIdx % 5 === 0) {
        onProgress(0.4 + (0.55 * (bIdx + 1)) / totalBlocks);
      }
    }

    flushPage();
    if (onProgress) onProgress(1.0);
    return pdf.output("blob");
  }

  // ── Headless / Node Vector jsPDF Fallback (Exact page size, font sizes & WinAnsi normalization) ──
  const pdf = new jsPDF({
    orientation,
    unit: "pt",
    format: [pageW, pageH],
  });

  const contentX = margins.left;
  const contentW = Math.max(72, pageW - margins.left - margins.right);
  let curY = margins.top;
  const bottomLimit = pageH - margins.bottom;

  const ensureSpace = (h: number) => {
    if (curY + h > bottomLimit && curY > margins.top) {
      pdf.addPage([pageW, pageH], orientation);
      curY = margins.top;
    }
  };

  for (const block of spec.blocks) {
    if (block.kind === "pageBreak") {
      pdf.addPage([pageW, pageH], orientation);
      curY = margins.top;
    } else if (block.kind === "hr") {
      ensureSpace(12);
      curY += 5;
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.75);
      pdf.line(contentX, curY, contentX + contentW, curY);
      curY += 7;
    } else if (block.kind === "paragraph") {
      curY += block.spaceBeforePt || 0;
      const firstRun = block.runs[0] || { text: "" };
      const sizePt = Math.max(7, Math.min(72, firstRun.fontSizePt || defaultSizePt));
      const style =
        firstRun.bold && firstRun.italic
          ? "bolditalic"
          : firstRun.bold
          ? "bold"
          : firstRun.italic
          ? "italic"
          : "normal";
      const [r, g, b] = hexToRgb(firstRun.colorHex || "#181A20");
      pdf.setFont("helvetica", style);
      pdf.setFontSize(sizePt);
      pdf.setTextColor(r, g, b);

      const prefix = block.bullet ? `${normalizeForJsPdfWinAnsi(block.bullet)} ` : "";
      const text = normalizeForJsPdfWinAnsi(
        prefix + block.runs.map((rn) => rn.text).join("")
      );
      const indent = block.indentPt || 0;
      const lineH = sizePt * (block.lineSpacingMult || 1.3);

      if (!text.trim()) {
        curY += lineH * 0.7;
        continue;
      }

      const wrapped: string[] = pdf.splitTextToSize(text, Math.max(40, contentW - indent));
      for (const ln of wrapped) {
        ensureSpace(lineH);
        const alignOpt =
          block.align === "center"
            ? "center"
            : block.align === "right"
            ? "right"
            : "left";
        const tx =
          alignOpt === "center"
            ? contentX + contentW / 2
            : alignOpt === "right"
            ? contentX + contentW
            : contentX + indent;
        pdf.text(ln, tx, curY + sizePt * 0.85, { align: alignOpt });
        curY += lineH;
      }
      curY += block.spaceAfterPt ?? 4;
    } else if (block.kind === "image" && block.pdfFormat) {
      let drawW = block.widthPt;
      let drawH = block.heightPt;
      if (drawW > contentW) {
        const ratio = contentW / drawW;
        drawW = contentW;
        drawH *= ratio;
      }
      ensureSpace(drawH);
      const drawX =
        block.align === "center"
          ? contentX + (contentW - drawW) / 2
          : block.align === "right"
          ? contentX + contentW - drawW
          : contentX;
      try {
        pdf.addImage(block.dataUrl, block.pdfFormat, drawX, curY, drawW, drawH, undefined, "FAST");
        curY += drawH + 8;
      } catch {
        // skip unsupported image in headless mode
      }
    } else if (block.kind === "table" && block.rows.length > 0) {
      const numCols = Math.max(...block.rows.map((r) => r.length), 1);
      const colW = contentW / numCols;
      for (const row of block.rows) {
        let maxLines = 1;
        const wrappedCells: string[][] = [];
        for (let c = 0; c < numCols; c++) {
          const cell = row[c] || { runs: [] };
          const txt = normalizeForJsPdfWinAnsi(cell.runs.map((rn) => rn.text).join(""));
          pdf.setFontSize(defaultSizePt - 0.5);
          const lines: string[] = txt ? pdf.splitTextToSize(txt, Math.max(24, colW - 10)) : [""];
          wrappedCells.push(lines);
          if (lines.length > maxLines) maxLines = lines.length;
        }
        const rowH = maxLines * (defaultSizePt * 1.25) + 8;
        ensureSpace(rowH);
        for (let c = 0; c < numCols; c++) {
          const cell = row[c] || { runs: [] };
          const x = contentX + c * colW;
          if (cell.shadingHex) {
            const [sr, sg, sb] = hexToRgb(cell.shadingHex);
            pdf.setFillColor(sr, sg, sb);
            pdf.rect(x, curY, colW, rowH, "F");
          }
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.5);
          pdf.rect(x, curY, colW, rowH, "D");

          const first = cell.runs[0];
          pdf.setFont("helvetica", first?.bold || cell.bold ? "bold" : "normal");
          pdf.setFontSize(first?.fontSizePt || defaultSizePt - 0.5);
          const [tr, tg, tb] = hexToRgb(first?.colorHex || "#181A20");
          pdf.setTextColor(tr, tg, tb);
          pdf.text(wrappedCells[c], x + 5, curY + defaultSizePt + 2);
        }
        curY += rowH;
      }
      curY += 6;
    }
  }

  if (onProgress) onProgress(1.0);
  return pdf.output("blob");
}

// ─────────────────────────────────────────────────────────────────────────────
// Clean HTML -> Styled Blocks & Plain Text Parser (Strips <style>/<script>!)
// ─────────────────────────────────────────────────────────────────────────────

const IGNORED_HTML_TAGS = new Set(["script", "style", "noscript", "template", "head", "svg"]);

export function parseHtmlToStyledBlocks(htmlStr: string): StyledDocBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlStr, "text/html");
  const root = doc.body || doc.documentElement;
  const blocks: StyledDocBlock[] = [];

  const collectInlineRuns = (
    node: Node,
    inherited: {
      bold?: boolean;
      italic?: boolean;
      underline?: boolean;
      strike?: boolean;
      script?: "super" | "sub";
      fontSizePt?: number;
      fontFamily?: string;
      colorHex?: string;
    }
  ): StyledRun[] => {
    if (node.nodeType === 3) {
      const val = (node.nodeValue || "").replace(/[ \t\r\n]+/g, " ");
      return val ? [{ text: val, ...inherited }] : [];
    }
    if (node.nodeType !== 1) return [];
    const el = node as Element;
    const tag = (el.localName || el.tagName || "").toLowerCase();
    if (IGNORED_HTML_TAGS.has(tag)) return [];
    if (tag === "br") return [{ text: "\n", ...inherited }];

    const next = { ...inherited };
    if (tag === "b" || tag === "strong") next.bold = true;
    if (tag === "i" || tag === "em") next.italic = true;
    if (tag === "u" || tag === "ins") next.underline = true;
    if (tag === "s" || tag === "del" || tag === "strike") next.strike = true;
    if (tag === "sup") next.script = "super";
    if (tag === "sub") next.script = "sub";
    if (tag === "code" || tag === "kbd") next.fontFamily = "Consolas, monospace";
    if (tag === "a") {
      next.colorHex = "#2563EB";
      next.underline = true;
    }

    const out: StyledRun[] = [];
    const children = el.childNodes;
    for (let i = 0; i < children.length; i++) {
      out.push(...collectInlineRuns(children[i], next));
    }
    return out;
  };

  const walkBlock = (node: Node) => {
    if (node.nodeType === 3) {
      const txt = (node.nodeValue || "").trim();
      if (txt) {
        blocks.push({
          kind: "paragraph",
          runs: [{ text: txt, fontSizePt: 11 }],
        });
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = (el.localName || el.tagName || "").toLowerCase();
    if (IGNORED_HTML_TAGS.has(tag)) return;

    if (tag === "hr") {
      blocks.push({ kind: "hr" });
      return;
    }

    if (/^h[1-6]$/.test(tag)) {
      const level = parseInt(tag[1], 10);
      const sizes: Record<number, number> = { 1: 22, 2: 18, 3: 15, 4: 13, 5: 12, 6: 11 };
      const runs = collectInlineRuns(el, {
        bold: true,
        fontSizePt: sizes[level] || 14,
        colorHex: "#0F172A",
      });
      if (runs.length > 0) {
        blocks.push({
          kind: "paragraph",
          spaceBeforePt: level <= 2 ? 10 : 6,
          spaceAfterPt: 6,
          borderBottomHex: level === 1 ? "#E2E8F0" : undefined,
          runs,
        });
      }
      return;
    }

    if (tag === "pre") {
      const raw = el.textContent || "";
      if (raw.trim()) {
        blocks.push({
          kind: "paragraph",
          shadingHex: "#F8FAFC",
          spaceBeforePt: 6,
          spaceAfterPt: 6,
          runs: [
            {
              text: raw.replace(/^\r?\n|\r?\n$/g, ""),
              fontFamily: "Consolas, monospace",
              fontSizePt: 9.5,
              colorHex: "#1E293B",
            },
          ],
        });
      }
      return;
    }

    if (tag === "ul" || tag === "ol") {
      let idx = 1;
      const items = el.childNodes;
      for (let i = 0; i < items.length; i++) {
        const child = items[i] as Element;
        if (child.nodeType === 1 && (child.localName || child.tagName).toLowerCase() === "li") {
          const runs = collectInlineRuns(child, { fontSizePt: 11 });
          if (runs.length > 0) {
            blocks.push({
              kind: "paragraph",
              indentPt: 14,
              spaceAfterPt: 3,
              bullet: tag === "ol" ? `${idx++}.` : "•",
              runs,
            });
          }
        }
      }
      return;
    }

    if (tag === "table") {
      const rows: StyledTableCell[][] = [];
      const trs = el.getElementsByTagName("tr");
      for (let r = 0; r < trs.length; r++) {
        const tr = trs[r];
        const rowCells: StyledTableCell[] = [];
        for (let c = 0; c < tr.childNodes.length; c++) {
          const cellEl = tr.childNodes[c] as Element;
          if (cellEl.nodeType !== 1) continue;
          const cTag = (cellEl.localName || cellEl.tagName).toLowerCase();
          if (cTag === "th" || cTag === "td") {
            const isHeader = cTag === "th";
            rowCells.push({
              bold: isHeader,
              shadingHex: isHeader ? "#F1F5F9" : undefined,
              runs: collectInlineRuns(cellEl, {
                bold: isHeader,
                fontSizePt: 10,
                colorHex: "#1E293B",
              }),
            });
          }
        }
        if (rowCells.length > 0) rows.push(rowCells);
      }
      if (rows.length > 0) {
        blocks.push({ kind: "table", rows });
      }
      return;
    }

    if (tag === "p" || tag === "blockquote" || tag === "li") {
      const runs = collectInlineRuns(el, {
        fontSizePt: 11,
        italic: tag === "blockquote" ? true : undefined,
        colorHex: tag === "blockquote" ? "#475569" : "#181A20",
      });
      if (runs.length > 0) {
        blocks.push({
          kind: "paragraph",
          indentPt: tag === "blockquote" ? 18 : 0,
          spaceAfterPt: 6,
          bullet: tag === "li" ? "•" : undefined,
          runs,
        });
      }
      return;
    }

    // Container element (div, section, article, main, body, etc.):
    // If it contains block-level children, recurse; otherwise treat inline runs as a paragraph.
    let hasBlockChild = false;
    const blockTagSet = new Set([
      "div",
      "section",
      "article",
      "main",
      "header",
      "footer",
      "p",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "ul",
      "ol",
      "li",
      "table",
      "pre",
      "blockquote",
      "hr",
    ]);
    for (let i = 0; i < el.childNodes.length; i++) {
      const c = el.childNodes[i] as Element;
      if (c.nodeType === 1 && blockTagSet.has((c.localName || c.tagName).toLowerCase())) {
        hasBlockChild = true;
        break;
      }
    }

    if (hasBlockChild) {
      for (let i = 0; i < el.childNodes.length; i++) {
        walkBlock(el.childNodes[i]);
      }
    } else {
      const runs = collectInlineRuns(el, { fontSizePt: 11 });
      if (runs.some((r) => r.text.trim())) {
        blocks.push({
          kind: "paragraph",
          spaceAfterPt: 5,
          runs,
        });
      }
    }
  };

  if (root) {
    for (let i = 0; i < root.childNodes.length; i++) {
      walkBlock(root.childNodes[i]);
    }
  }

  return blocks;
}

export function extractCleanTextFromHtml(htmlStr: string): string {
  const blocks = parseHtmlToStyledBlocks(htmlStr);
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.kind === "paragraph") {
      const txt = b.runs.map((r) => r.text).join("").trim();
      if (txt) lines.push(b.bullet ? `${b.bullet} ${txt}` : txt);
    } else if (b.kind === "table") {
      for (const row of b.rows) {
        lines.push(row.map((c) => c.runs.map((r) => r.text).join("").trim()).join("  |  "));
      }
    } else if (b.kind === "hr") {
      lines.push("----------------------------------------");
    }
  }
  return lines.join("\n\n");
}

export async function htmlToPdf(
  htmlStr: string,
  onProgress?: (p: number) => void
): Promise<Blob> {
  if (onProgress) onProgress(0.25);
  const blocks = parseHtmlToStyledBlocks(htmlStr);
  if (onProgress) onProgress(0.45);
  return renderStyledDocumentToPdf(
    {
      pageWidthPt: 595.28,
      pageHeightPt: 841.89,
      marginsPt: { top: 48, right: 48, bottom: 48, left: 48 },
      blocks,
    },
    onProgress
  );
}

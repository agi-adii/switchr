import type jsPDF from "jspdf";
import JSZip from "jszip";
import {
  mapLegacySymbolCode,
  normalizeForJsPdfWinAnsi,
  replacePuaSymbols,
} from "./unicode-symbols";

// ─────────────────────────────────────────────────────────────────────────────
// Types for Visual PPTX Slide Representation
// ─────────────────────────────────────────────────────────────────────────────

export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number; // 0..1
  hex: string; // "#RRGGBB"
  css: string; // "rgba(r,g,b,a)"
}

export type VisualFill =
  | { type: "none" }
  | { type: "solid"; color: RgbaColor }
  | {
      type: "gradient";
      angleDeg: number;
      stops: Array<{ pos: number; color: RgbaColor }>;
    }
  | { type: "image"; dataUrl: string; mimeType: string };

export interface VisualStroke {
  color: RgbaColor;
  widthPt: number;
  dashed?: boolean;
}

export interface VisualTextRun {
  text: string;
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  script?: "super" | "sub";
  color: RgbaColor;
}

export interface VisualParagraph {
  align: "left" | "center" | "right" | "justify";
  level: number;
  bullet?: string;
  spaceBeforePt: number;
  spaceAfterPt: number;
  lineSpacingMult: number;
  lineSpacingPt?: number;
  runs: VisualTextRun[];
}

export interface VisualTransform {
  xEmu: number;
  yEmu: number;
  wEmu: number;
  hEmu: number;
  rotDeg: number;
  flipH: boolean;
  flipV: boolean;
}

export type VisualElement =
  | {
      kind: "shape";
      xfrm: VisualTransform;
      geom: string; // rect, roundRect, ellipse, triangle, line, rightArrow, etc.
      roundRadiusRatio?: number;
      fill: VisualFill;
      stroke?: VisualStroke;
      anchor: "top" | "middle" | "bottom";
      insetsPt: { left: number; top: number; right: number; bottom: number };
      paragraphs: VisualParagraph[];
    }
  | {
      kind: "image";
      xfrm: VisualTransform;
      dataUrl: string;
      mimeType: string;
      pdfFormat: "PNG" | "JPEG" | "WEBP" | null;
      crop?: { l: number; t: number; r: number; b: number };
      stroke?: VisualStroke;
    }
  | {
      kind: "table";
      xfrm: VisualTransform;
      colWidthsEmu: number[];
      rows: Array<{
        heightEmu: number;
        cells: Array<{
          fill: VisualFill;
          borderColor?: RgbaColor;
          anchor: "top" | "middle" | "bottom";
          gridSpan: number;
          rowSpan: number;
          hMerge?: boolean;
          vMerge?: boolean;
          paragraphs: VisualParagraph[];
        }>;
      }>;
    };

export interface VisualSlide {
  slideNumber: number;
  widthEmu: number;
  heightEmu: number;
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
  orientation: "landscape" | "portrait";
  background: VisualFill;
  elements: VisualElement[];
}

export interface VisualPresentation {
  widthEmu: number;
  heightEmu: number;
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
  orientation: "landscape" | "portrait";
  slides: VisualSlide[];
}

interface ThemeData {
  colors: Record<string, string>; // e.g. dk1 -> "#000000"
  majorFont: string;
  minorFont: string;
}

interface LevelStyleDefaults {
  fontSizePt?: number;
  bold?: boolean;
  color?: RgbaColor;
  align?: "left" | "center" | "right" | "justify";
  bullet?: string;
  buAutoNum?: boolean;
  buNone?: boolean;
}

interface MasterTxStyles {
  titleLevels: Record<number, LevelStyleDefaults>;
  bodyLevels: Record<number, LevelStyleDefaults>;
  otherLevels: Record<number, LevelStyleDefaults>;
}

interface PlaceholderDefaults {
  xfrm?: VisualTransform;
  fill?: VisualFill;
  stroke?: VisualStroke;
  anchor?: "top" | "middle" | "bottom";
  defaultFontSizePt?: number;
  defaultBold?: boolean;
  defaultColor?: RgbaColor;
  defaultAlign?: "left" | "center" | "right" | "justify";
  levels?: Record<number, LevelStyleDefaults>;
}

// 1 inch = 914400 EMUs, 1 pt = 12700 EMUs, 1 mm = 36000 EMUs
const EMU_PER_PT = 12700;
const EMU_PER_MM = 36000;

// ─────────────────────────────────────────────────────────────────────────────
// 1. XML, Path & Color Utilities
// ─────────────────────────────────────────────────────────────────────────────

function getTags(parent: globalThis.Document | Element, localName: string): Element[] {
  if (typeof parent.getElementsByTagNameNS === "function") {
    const nsNodes = parent.getElementsByTagNameNS("*", localName);
    if (nsNodes && nsNodes.length > 0) {
      return Array.from(nsNodes);
    }
  }
  const direct = parent.getElementsByTagName(localName);
  return direct && direct.length > 0 ? Array.from(direct) : [];
}

function getDirectChildren(parent: Element, localName?: string): Element[] {
  const out: Element[] = [];
  const children = parent.childNodes;
  if (!children) return out;
  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    if (node.nodeType === 1) {
      const el = node as Element;
      const ln = el.localName || (el.tagName.includes(":") ? el.tagName.split(":")[1] : el.tagName);
      if (!localName || ln === localName) {
        out.push(el);
      }
    }
  }
  return out;
}

function getFirstDirectChild(parent: Element, localName: string): Element | undefined {
  return getDirectChildren(parent, localName)[0];
}

function getLocalName(el: Element): string {
  return el.localName || (el.tagName.includes(":") ? el.tagName.split(":")[1] : el.tagName);
}

function getAttr(el: Element | undefined, localName: string): string {
  if (!el) return "";
  const direct = el.getAttribute(localName);
  if (direct !== null) return direct;
  const prefixes = ["r", "a", "p", "w"];
  for (const prefix of prefixes) {
    const val = el.getAttribute(`${prefix}:${localName}`);
    if (val !== null) return val;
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
  const normalized = target.replace(/\\/g, "/").trim();
  if (!normalized) return "";
  if (normalized.startsWith("/")) return normalized.replace(/^\/+/, "");
  const stack = baseDir ? baseDir.split("/").filter(Boolean) : [];
  for (const part of normalized.split("/").filter(Boolean)) {
    if (part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

function dirOf(zipPath: string): string {
  const idx = zipPath.lastIndexOf("/");
  return idx >= 0 ? zipPath.slice(0, idx) : "";
}

function relsPathFor(zipPath: string): string {
  const idx = zipPath.lastIndexOf("/");
  if (idx < 0) return `_rels/${zipPath}.rels`;
  return `${zipPath.slice(0, idx)}/_rels/${zipPath.slice(idx + 1)}.rels`;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function makeRgba(r: number, g: number, b: number, a = 1): RgbaColor {
  const cr = clampByte(r);
  const cg = clampByte(g);
  const cb = clampByte(b);
  const ca = Math.max(0, Math.min(1, a));
  const hex =
    "#" +
    cr.toString(16).padStart(2, "0") +
    cg.toString(16).padStart(2, "0") +
    cb.toString(16).padStart(2, "0");
  return {
    r: cr,
    g: cg,
    b: cb,
    a: ca,
    hex: hex.toUpperCase(),
    css: ca >= 0.999 ? hex : `rgba(${cr}, ${cg}, ${cb}, ${ca.toFixed(3)})`,
  };
}

function hexToRgba(hex: string, a = 1): RgbaColor {
  const clean = hex.replace(/^#/, "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return makeRgba(r, g, b, a);
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return makeRgba(r, g, b, a);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = clampByte(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
    clampByte(hue2rgb(p, q, h) * 255),
    clampByte(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

const PRESET_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#FFFFFF",
  red: "#FF0000",
  green: "#008000",
  blue: "#0000FF",
  yellow: "#FFFF00",
  cyan: "#00FFFF",
  magenta: "#FF00FF",
  gray: "#808080",
  grey: "#808080",
  dkGray: "#A9A9A9",
  ltGray: "#D3D3D3",
  orange: "#FFA500",
  purple: "#800080",
  navy: "#000080",
  teal: "#008080",
  silver: "#C0C0C0",
};

const DEFAULT_THEME_COLORS: Record<string, string> = {
  dk1: "#000000",
  lt1: "#FFFFFF",
  dk2: "#1F497D",
  lt2: "#EEECE1",
  accent1: "#4F81BD",
  accent2: "#C0504D",
  accent3: "#9BBB59",
  accent4: "#8064A2",
  accent5: "#4BACC6",
  accent6: "#F79646",
  hlink: "#0000FF",
  folHlink: "#800080",
};

const DEFAULT_COLOR_MAP: Record<string, string> = {
  bg1: "lt1",
  tx1: "dk1",
  bg2: "lt2",
  tx2: "dk2",
  accent1: "accent1",
  accent2: "accent2",
  accent3: "accent3",
  accent4: "accent4",
  accent5: "accent5",
  accent6: "accent6",
  hlink: "hlink",
  folHlink: "folHlink",
};

function applyColorModifiers(base: RgbaColor, colorNode: Element): RgbaColor {
  let { r, g, b, a } = base;

  const alphaEl = getTags(colorNode, "alpha")[0];
  if (alphaEl) {
    const val = parseInt(getAttr(alphaEl, "val"), 10);
    if (!Number.isNaN(val)) a = val / 100000;
  }

  const lumModEl = getTags(colorNode, "lumMod")[0];
  const lumOffEl = getTags(colorNode, "lumOff")[0];
  if (lumModEl || lumOffEl) {
    const [h, s, l0] = rgbToHsl(r, g, b);
    let l = l0;
    if (lumModEl) {
      const mod = parseInt(getAttr(lumModEl, "val"), 10);
      if (!Number.isNaN(mod)) l = l * (mod / 100000);
    }
    if (lumOffEl) {
      const off = parseInt(getAttr(lumOffEl, "val"), 10);
      if (!Number.isNaN(off)) l = l + off / 100000;
    }
    l = Math.max(0, Math.min(1, l));
    [r, g, b] = hslToRgb(h, s, l);
  }

  const tintEl = getTags(colorNode, "tint")[0];
  if (tintEl) {
    const val = parseInt(getAttr(tintEl, "val"), 10);
    if (!Number.isNaN(val)) {
      const t = val / 100000;
      r = r * t + 255 * (1 - t);
      g = g * t + 255 * (1 - t);
      b = b * t + 255 * (1 - t);
    }
  }

  const shadeEl = getTags(colorNode, "shade")[0];
  if (shadeEl) {
    const val = parseInt(getAttr(shadeEl, "val"), 10);
    if (!Number.isNaN(val)) {
      const sh = val / 100000;
      r *= sh;
      g *= sh;
      b *= sh;
    }
  }

  return makeRgba(r, g, b, a);
}

function resolveColorNode(
  container: Element | undefined,
  theme: ThemeData,
  clrMap: Record<string, string>
): RgbaColor | undefined {
  if (!container) return undefined;

  const srgb = getTags(container, "srgbClr")[0];
  if (srgb) {
    const val = getAttr(srgb, "val");
    if (val) return applyColorModifiers(hexToRgba(val), srgb);
  }

  const scheme = getTags(container, "schemeClr")[0];
  if (scheme) {
    const rawSlot = getAttr(scheme, "val");
    const mappedSlot = clrMap[rawSlot] || rawSlot;
    const hex = theme.colors[mappedSlot] || DEFAULT_THEME_COLORS[mappedSlot] || "#1E293B";
    return applyColorModifiers(hexToRgba(hex), scheme);
  }

  const prst = getTags(container, "prstClr")[0];
  if (prst) {
    const val = getAttr(prst, "val");
    const hex = PRESET_COLORS[val] || "#000000";
    return applyColorModifiers(hexToRgba(hex), prst);
  }

  const sys = getTags(container, "sysClr")[0];
  if (sys) {
    const lastClr = getAttr(sys, "lastClr") || "000000";
    return applyColorModifiers(hexToRgba(lastClr), sys);
  }

  return undefined;
}

function detectImageFormat(
  bytes: Uint8Array,
  mediaPath: string
): { mimeType: string; pdfFormat: "PNG" | "JPEG" | "WEBP" | null } | null {
  if (!bytes || bytes.length < 4) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mimeType: "image/png", pdfFormat: "PNG" };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", pdfFormat: "JPEG" };
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { mimeType: "image/gif", pdfFormat: null };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", pdfFormat: "WEBP" };
  }
  if (mediaPath.toLowerCase().endsWith(".svg")) {
    return { mimeType: "image/svg+xml", pdfFormat: null };
  }
  return null;
}

async function loadImageFromZip(
  zip: JSZip,
  mediaPath: string
): Promise<{ dataUrl: string; mimeType: string; pdfFormat: "PNG" | "JPEG" | "WEBP" | null } | null> {
  if (!mediaPath) return null;
  const mediaFile = zip.file(mediaPath) || zip.file(mediaPath.replace(/^\/+/, ""));
  if (!mediaFile) return null;
  try {
    const uint8 = await mediaFile.async("uint8array");
    const fmt = detectImageFormat(uint8, mediaPath);
    if (!fmt) return null;
    const base64 = await mediaFile.async("base64");
    return {
      dataUrl: `data:${fmt.mimeType};base64,${base64}`,
      mimeType: fmt.mimeType,
      pdfFormat: fmt.pdfFormat,
    };
  } catch {
    return null;
  }
}

async function parseRels(
  zip: JSZip,
  domParser: DOMParser,
  xmlPath: string
): Promise<Record<string, { target: string; type: string }>> {
  const relsFile = zip.file(relsPathFor(xmlPath));
  const map: Record<string, { target: string; type: string }> = {};
  if (!relsFile) return map;
  try {
    const xml = await relsFile.async("text");
    const doc = domParser.parseFromString(xml, "text/xml");
    const base = dirOf(xmlPath);
    for (const rel of getTags(doc, "Relationship")) {
      const id = getAttr(rel, "Id");
      const target = getAttr(rel, "Target");
      const type = getAttr(rel, "Type");
      const targetMode = getAttr(rel, "TargetMode");
      if (id && target && targetMode.toLowerCase() !== "external") {
        map[id] = { target: resolveZipPath(base, target), type };
      }
    }
  } catch {
    // ignore malformed rels
  }
  return map;
}

async function resolveFill(
  container: Element | undefined,
  rels: Record<string, { target: string; type: string }>,
  zip: JSZip,
  theme: ThemeData,
  clrMap: Record<string, string>
): Promise<VisualFill | undefined> {
  if (!container) return undefined;

  if (getFirstDirectChild(container, "noFill")) {
    return { type: "none" };
  }

  const solid = getFirstDirectChild(container, "solidFill");
  if (solid) {
    const color = resolveColorNode(solid, theme, clrMap);
    if (color) return { type: "solid", color };
  }

  const grad = getFirstDirectChild(container, "gradFill");
  if (grad) {
    const lin = getTags(grad, "lin")[0];
    const angRaw = lin ? parseInt(getAttr(lin, "ang") || "0", 10) : 5400000;
    const angleDeg = (angRaw / 60000) % 360;
    const stops: Array<{ pos: number; color: RgbaColor }> = [];
    for (const gs of getTags(grad, "gs")) {
      const posRaw = parseInt(getAttr(gs, "pos") || "0", 10);
      const col = resolveColorNode(gs, theme, clrMap);
      if (col) {
        stops.push({ pos: Math.max(0, Math.min(1, posRaw / 100000)), color: col });
      }
    }
    if (stops.length > 0) {
      stops.sort((a, b) => a.pos - b.pos);
      return { type: "gradient", angleDeg, stops };
    }
  }

  const blipFill = getFirstDirectChild(container, "blipFill");
  if (blipFill) {
    const blip = getTags(blipFill, "blip")[0];
    const embedId = getAttr(blip, "embed");
    const rel = rels[embedId];
    if (rel) {
      const img = await loadImageFromZip(zip, rel.target);
      if (img) {
        return { type: "image", dataUrl: img.dataUrl, mimeType: img.mimeType };
      }
    }
  }

  return undefined;
}

function resolveStroke(
  spPr: Element | undefined,
  theme: ThemeData,
  clrMap: Record<string, string>
): VisualStroke | undefined {
  if (!spPr) return undefined;
  const ln = getFirstDirectChild(spPr, "ln");
  if (!ln) return undefined;
  if (getFirstDirectChild(ln, "noFill")) return undefined;
  const solid = getFirstDirectChild(ln, "solidFill");
  if (!solid) return undefined;
  const color = resolveColorNode(solid, theme, clrMap);
  if (!color) return undefined;
  const wEmu = parseInt(getAttr(ln, "w") || "12700", 10);
  const widthPt = Math.max(0.5, wEmu / EMU_PER_PT);
  const prstDash = getTags(ln, "prstDash")[0];
  const dashVal = getAttr(prstDash, "val");
  return {
    color,
    widthPt,
    dashed: Boolean(dashVal && dashVal !== "solid"),
  };
}

function parseTransform(el: Element | undefined): VisualTransform | undefined {
  if (!el) return undefined;
  const xfrm = getFirstDirectChild(el, "xfrm") || getTags(el, "xfrm")[0];
  if (!xfrm) return undefined;
  const off = getFirstDirectChild(xfrm, "off") || getTags(xfrm, "off")[0];
  const ext = getFirstDirectChild(xfrm, "ext") || getTags(xfrm, "ext")[0];
  if (!off || !ext) return undefined;
  const xEmu = parseInt(getAttr(off, "x") || "0", 10);
  const yEmu = parseInt(getAttr(off, "y") || "0", 10);
  const wEmu = parseInt(getAttr(ext, "cx") || "0", 10);
  const hEmu = parseInt(getAttr(ext, "cy") || "0", 10);
  if (Number.isNaN(wEmu) || Number.isNaN(hEmu)) return undefined;
  const rotRaw = parseInt(getAttr(xfrm, "rot") || "0", 10);
  return {
    xEmu,
    yEmu,
    wEmu,
    hEmu,
    rotDeg: Number.isNaN(rotRaw) ? 0 : rotRaw / 60000,
    flipH: getAttr(xfrm, "flipH") === "1",
    flipV: getAttr(xfrm, "flipV") === "1",
  };
}

function mapFontFamily(typeface: string, theme: ThemeData): string {
  if (!typeface) return theme.minorFont || "Calibri, Arial, sans-serif";
  if (typeface === "+mj-lt" || typeface === "+mj-ea") return theme.majorFont || "Calibri, Arial, sans-serif";
  if (typeface === "+mn-lt" || typeface === "+mn-ea") return theme.minorFont || "Calibri, Arial, sans-serif";
  return typeface;
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Theme, Master, Layout & Slide Parser
// ─────────────────────────────────────────────────────────────────────────────

async function parseTheme(
  zip: JSZip,
  domParser: DOMParser,
  themePath: string
): Promise<ThemeData> {
  const theme: ThemeData = {
    colors: { ...DEFAULT_THEME_COLORS },
    majorFont: "Calibri",
    minorFont: "Calibri",
  };
  const file = zip.file(themePath) || zip.file("ppt/theme/theme1.xml");
  if (!file) return theme;
  try {
    const xml = await file.async("text");
    const doc = domParser.parseFromString(xml, "text/xml");
    const clrScheme = getTags(doc, "clrScheme")[0];
    if (clrScheme) {
      for (const slot of Object.keys(DEFAULT_THEME_COLORS)) {
        const slotEl = getTags(clrScheme, slot)[0];
        if (!slotEl) continue;
        const srgb = getTags(slotEl, "srgbClr")[0];
        const sys = getTags(slotEl, "sysClr")[0];
        const hex = getAttr(srgb, "val") || getAttr(sys, "lastClr");
        if (hex) theme.colors[slot] = `#${hex.replace(/^#/, "")}`;
      }
    }
    const fontScheme = getTags(doc, "fontScheme")[0];
    if (fontScheme) {
      const mj = getTags(fontScheme, "majorFont")[0];
      const mn = getTags(fontScheme, "minorFont")[0];
      const mjLatin = mj ? getTags(mj, "latin")[0] : undefined;
      const mnLatin = mn ? getTags(mn, "latin")[0] : undefined;
      if (getAttr(mjLatin, "typeface")) theme.majorFont = getAttr(mjLatin, "typeface");
      if (getAttr(mnLatin, "typeface")) theme.minorFont = getAttr(mnLatin, "typeface");
    }
  } catch {
    // use defaults
  }
  return theme;
}

async function parseBackground(
  doc: globalThis.Document,
  rels: Record<string, { target: string; type: string }>,
  zip: JSZip,
  theme: ThemeData,
  clrMap: Record<string, string>
): Promise<VisualFill | undefined> {
  const bg = getTags(doc, "bg")[0];
  if (!bg) return undefined;

  const bgPr = getFirstDirectChild(bg, "bgPr") || getTags(bg, "bgPr")[0];
  if (bgPr) {
    const fill = await resolveFill(bgPr, rels, zip, theme, clrMap);
    if (fill && fill.type !== "none") return fill;
  }

  const bgRef = getFirstDirectChild(bg, "bgRef") || getTags(bg, "bgRef")[0];
  if (bgRef) {
    const col = resolveColorNode(bgRef, theme, clrMap);
    if (col) return { type: "solid", color: col };
  }

  return undefined;
}

function parseLevelContainer(
  container: Element | undefined,
  theme: ThemeData,
  clrMap: Record<string, string>
): Record<number, LevelStyleDefaults> {
  const levels: Record<number, LevelStyleDefaults> = {};
  if (!container) return levels;
  for (let lvl = 1; lvl <= 9; lvl++) {
    const pPr = getFirstDirectChild(container, `lvl${lvl}pPr`) || getTags(container, `lvl${lvl}pPr`)[0];
    if (!pPr) continue;
    const defRPr = getFirstDirectChild(pPr, "defRPr") || getTags(pPr, "defRPr")[0];
    const sz = defRPr ? parseInt(getAttr(defRPr, "sz"), 10) : NaN;
    const algn = getAttr(pPr, "algn");
    const buNone = Boolean(getFirstDirectChild(pPr, "buNone"));
    const buAutoNum = Boolean(getFirstDirectChild(pPr, "buAutoNum"));
    const buFontEl = getFirstDirectChild(pPr, "buFont");
    const buFont = getAttr(buFontEl, "typeface");
    const buCharEl = getFirstDirectChild(pPr, "buChar");
    const rawBuChar = buCharEl ? getAttr(buCharEl, "char") : "";
    const bullet = rawBuChar ? mapLegacySymbolCode(rawBuChar, buFont) : undefined;

    levels[lvl - 1] = {
      fontSizePt: !Number.isNaN(sz) ? sz / 100 : undefined,
      bold: defRPr && getAttr(defRPr, "b") !== "" ? getAttr(defRPr, "b") === "1" || getAttr(defRPr, "b") === "true" : undefined,
      color: defRPr ? resolveColorNode(getFirstDirectChild(defRPr, "solidFill"), theme, clrMap) : undefined,
      align:
        algn === "ctr" ? "center" : algn === "r" ? "right" : algn === "just" ? "justify" : algn === "l" ? "left" : undefined,
      bullet,
      buAutoNum: buAutoNum || undefined,
      buNone: buNone || undefined,
    };
  }
  return levels;
}

function mergeLevelMaps(
  base?: Record<number, LevelStyleDefaults>,
  override?: Record<number, LevelStyleDefaults>
): Record<number, LevelStyleDefaults> {
  const merged: Record<number, LevelStyleDefaults> = {};
  for (let i = 0; i < 9; i++) {
    const b = base?.[i];
    const o = override?.[i];
    if (!b && !o) continue;
    merged[i] = {
      fontSizePt: o?.fontSizePt ?? b?.fontSizePt,
      bold: o?.bold ?? b?.bold,
      color: o?.color ?? b?.color,
      align: o?.align ?? b?.align,
      bullet: o?.buNone ? undefined : o?.bullet ?? b?.bullet,
      buAutoNum: o?.buNone ? false : o?.buAutoNum ?? b?.buAutoNum,
      buNone: o?.buNone ?? b?.buNone,
    };
  }
  return merged;
}

function parseMasterTxStyles(
  doc: globalThis.Document,
  theme: ThemeData,
  clrMap: Record<string, string>
): MasterTxStyles {
  const txStyles = getTags(doc, "txStyles")[0];
  const titleStyle = txStyles ? getFirstDirectChild(txStyles, "titleStyle") || getTags(txStyles, "titleStyle")[0] : undefined;
  const bodyStyle = txStyles ? getFirstDirectChild(txStyles, "bodyStyle") || getTags(txStyles, "bodyStyle")[0] : undefined;
  const otherStyle = txStyles ? getFirstDirectChild(txStyles, "otherStyle") || getTags(txStyles, "otherStyle")[0] : undefined;
  return {
    titleLevels: parseLevelContainer(titleStyle, theme, clrMap),
    bodyLevels: parseLevelContainer(bodyStyle, theme, clrMap),
    otherLevels: parseLevelContainer(otherStyle, theme, clrMap),
  };
}

function collectPlaceholders(
  doc: globalThis.Document,
  theme: ThemeData,
  clrMap: Record<string, string>
): Record<string, PlaceholderDefaults> {
  const map: Record<string, PlaceholderDefaults> = {};
  for (const sp of getTags(doc, "sp")) {
    const ph = getTags(sp, "ph")[0];
    if (!ph) continue;
    const spPr = getFirstDirectChild(sp, "spPr") || getTags(sp, "spPr")[0];
    const xfrm = parseTransform(spPr);
    const txBody = getFirstDirectChild(sp, "txBody") || getTags(sp, "txBody")[0];
    const bodyPr = txBody ? getFirstDirectChild(txBody, "bodyPr") : undefined;
    const anchorAttr = getAttr(bodyPr, "anchor");
    const anchor: "top" | "middle" | "bottom" | undefined =
      anchorAttr === "ctr" ? "middle" : anchorAttr === "b" ? "bottom" : anchorAttr === "t" ? "top" : undefined;

    const lstStyle = txBody ? getFirstDirectChild(txBody, "lstStyle") || getTags(txBody, "lstStyle")[0] : undefined;
    const levels = parseLevelContainer(lstStyle, theme, clrMap);
    const lvl0 = levels[0];

    const entry: PlaceholderDefaults = {
      xfrm,
      anchor,
      defaultFontSizePt: lvl0?.fontSizePt,
      defaultBold: lvl0?.bold,
      defaultColor: lvl0?.color,
      defaultAlign: lvl0?.align,
      levels,
    };

    const type = getAttr(ph, "type");
    const idx = getAttr(ph, "idx");
    if (type && idx) map[`${type}:${idx}`] = entry;
    if (type && !map[`type:${type}`]) map[`type:${type}`] = entry;
    if (idx && !map[`idx:${idx}`]) map[`idx:${idx}`] = entry;
  }
  return map;
}

function parseParagraphs(
  txBody: Element | undefined,
  theme: ThemeData,
  clrMap: Record<string, string>,
  defaults: {
    fontSizePt: number;
    bold: boolean;
    color: RgbaColor;
    align: "left" | "center" | "right" | "justify";
    inheritedLevels?: Record<number, LevelStyleDefaults>;
    fontScale?: number;
    lnSpcReduction?: number;
  }
): VisualParagraph[] {
  if (!txBody) return [];
  const paragraphs: VisualParagraph[] = [];

  const lstStyle = getFirstDirectChild(txBody, "lstStyle");
  const shapeLevels = parseLevelContainer(lstStyle, theme, clrMap);
  const lvlDefaults = mergeLevelMaps(defaults.inheritedLevels, shapeLevels);
  const fontScale = defaults.fontScale ?? 1;
  const lnSpcScale = 1 - (defaults.lnSpcReduction ?? 0);

  let autoNumCounter = 1;
  for (const p of getDirectChildren(txBody, "p")) {
    const pPr = getFirstDirectChild(p, "pPr");
    const level = pPr ? parseInt(getAttr(pPr, "lvl") || "0", 10) || 0 : 0;
    const lvlDef = lvlDefaults[level] || lvlDefaults[0] || {};

    const algnAttr = getAttr(pPr, "algn");
    const align: "left" | "center" | "right" | "justify" =
      algnAttr === "ctr"
        ? "center"
        : algnAttr === "r"
        ? "right"
        : algnAttr === "just"
        ? "justify"
        : algnAttr === "l"
        ? "left"
        : lvlDef.align || defaults.align;

    // Bullet detection (respecting pPr -> inherited layout/master level style)
    let bullet: string | undefined;
    const pBuNone = pPr ? Boolean(getFirstDirectChild(pPr, "buNone")) : false;
    if (!pBuNone) {
      const buFontEl = pPr ? getFirstDirectChild(pPr, "buFont") : undefined;
      const buFont = getAttr(buFontEl, "typeface");
      const buCharEl = pPr ? getFirstDirectChild(pPr, "buChar") : undefined;
      const buAutoNumEl = pPr ? getFirstDirectChild(pPr, "buAutoNum") : undefined;

      if (buCharEl) {
        const rawChar = getAttr(buCharEl, "char");
        bullet = rawChar ? mapLegacySymbolCode(rawChar, buFont) : "•";
      } else if (buAutoNumEl || lvlDef.buAutoNum) {
        const startAt = parseInt(getAttr(buAutoNumEl, "startAt") || "0", 10);
        if (startAt > 0 && autoNumCounter === 1) autoNumCounter = startAt;
        bullet = `${autoNumCounter++}.`;
      } else if (!lvlDef.buNone && lvlDef.bullet) {
        bullet = lvlDef.bullet;
      } else if (!lvlDef.buNone && level > 0) {
        bullet = "•";
      }
    }

    // Spacing
    let spaceBeforePt = 0;
    let spaceAfterPt = 4;
    let lineSpacingMult = 1.2;
    let lineSpacingPt: number | undefined;
    if (pPr) {
      const spcBef = getFirstDirectChild(pPr, "spcBef");
      const spcBefPts = spcBef ? getTags(spcBef, "spcPts")[0] : undefined;
      if (spcBefPts) spaceBeforePt = ((parseInt(getAttr(spcBefPts, "val"), 10) || 0) / 100) * fontScale;

      const spcAft = getFirstDirectChild(pPr, "spcAft");
      const spcAftPts = spcAft ? getTags(spcAft, "spcPts")[0] : undefined;
      if (spcAftPts) spaceAfterPt = ((parseInt(getAttr(spcAftPts, "val"), 10) || 0) / 100) * fontScale;

      const lnSpc = getFirstDirectChild(pPr, "lnSpc");
      const spcPct = lnSpc ? getTags(lnSpc, "spcPct")[0] : undefined;
      const spcPts = lnSpc ? getTags(lnSpc, "spcPts")[0] : undefined;
      if (spcPct) {
        const pct = parseInt(getAttr(spcPct, "val"), 10);
        if (!Number.isNaN(pct) && pct > 50000) lineSpacingMult = pct / 100000;
      } else if (spcPts) {
        const pts = parseInt(getAttr(spcPts, "val"), 10);
        if (!Number.isNaN(pts) && pts > 0) lineSpacingPt = (pts / 100) * fontScale;
      }
    }
    lineSpacingMult = Math.max(0.85, lineSpacingMult * lnSpcScale);

    const pDefRPr = pPr ? getFirstDirectChild(pPr, "defRPr") : undefined;
    const pDefSz = pDefRPr ? parseInt(getAttr(pDefRPr, "sz"), 10) : NaN;
    const pDefColor = pDefRPr
      ? resolveColorNode(getFirstDirectChild(pDefRPr, "solidFill"), theme, clrMap)
      : undefined;

    const runs: VisualTextRun[] = [];
    for (const child of getDirectChildren(p)) {
      const ln = getLocalName(child);
      if (ln === "r" || ln === "fld") {
        const tEl = getFirstDirectChild(child, "t") || getTags(child, "t")[0];
        const rPr = getFirstDirectChild(child, "rPr");
        const latin = rPr ? getFirstDirectChild(rPr, "latin") : undefined;
        const symFontEl = rPr ? getFirstDirectChild(rPr, "sym") : undefined;
        const rawTypeface = getAttr(latin, "typeface") || getAttr(symFontEl, "typeface");

        const rawText = replacePuaSymbols(
          (tEl?.textContent || "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ""),
          rawTypeface
        );
        if (!rawText) continue;

        const szRaw = rPr ? parseInt(getAttr(rPr, "sz"), 10) : NaN;
        const unscaledSizePt = !Number.isNaN(szRaw)
          ? szRaw / 100
          : !Number.isNaN(pDefSz)
          ? pDefSz / 100
          : lvlDef.fontSizePt || defaults.fontSizePt;
        const fontSizePt = Math.round(unscaledSizePt * fontScale * 100) / 100;

        const bAttr = getAttr(rPr, "b");
        const bold = bAttr !== "" ? bAttr === "1" || bAttr === "true" : lvlDef.bold ?? defaults.bold;
        const iAttr = getAttr(rPr, "i");
        const italic = iAttr === "1" || iAttr === "true";
        const uAttr = getAttr(rPr, "u");
        const underline = Boolean(uAttr && uAttr !== "none");
        const strikeAttr = getAttr(rPr, "strike");
        const strike = Boolean(strikeAttr && strikeAttr !== "noStrike");
        const baselineRaw = rPr ? parseInt(getAttr(rPr, "baseline") || "0", 10) : 0;
        const script: "super" | "sub" | undefined =
          baselineRaw > 5000 ? "super" : baselineRaw < -5000 ? "sub" : undefined;

        const fontFamily = mapFontFamily(rawTypeface, theme);

        const rColor =
          (rPr ? resolveColorNode(getFirstDirectChild(rPr, "solidFill"), theme, clrMap) : undefined) ||
          pDefColor ||
          lvlDef.color ||
          defaults.color;

        runs.push({
          text: rawText,
          fontFamily,
          fontSizePt,
          bold,
          italic,
          underline,
          strike,
          script,
          color: rColor,
        });
      } else if (ln === "sym") {
        const symFont = getAttr(child, "typeface");
        const symChar = getAttr(child, "char");
        const mapped = mapLegacySymbolCode(symChar, symFont);
        if (mapped) {
          const prevRun = runs[runs.length - 1];
          runs.push({
            text: mapped,
            fontFamily: prevRun?.fontFamily || theme.minorFont,
            fontSizePt: prevRun?.fontSizePt || Math.round((lvlDef.fontSizePt || defaults.fontSizePt) * fontScale * 100) / 100,
            bold: prevRun?.bold ?? (lvlDef.bold ?? defaults.bold),
            italic: false,
            underline: false,
            strike: false,
            color: prevRun?.color || pDefColor || lvlDef.color || defaults.color,
          });
        }
      } else if (ln === "br") {
        runs.push({
          text: "\n",
          fontFamily: theme.minorFont,
          fontSizePt: Math.round((lvlDef.fontSizePt || defaults.fontSizePt) * fontScale * 100) / 100,
          bold: false,
          italic: false,
          underline: false,
          strike: false,
          color: defaults.color,
        });
      }
    }

    if (runs.length > 0) {
      paragraphs.push({
        align,
        level,
        bullet,
        spaceBeforePt,
        spaceAfterPt,
        lineSpacingMult,
        lineSpacingPt,
        runs,
      });
    }
  }

  return paragraphs;
}

function mapChildTransform(
  child: VisualTransform,
  grpXfrm: VisualTransform,
  chOffX: number,
  chOffY: number,
  chExtW: number,
  chExtH: number
): VisualTransform {
  const scaleX = chExtW > 0 ? grpXfrm.wEmu / chExtW : 1;
  const scaleY = chExtH > 0 ? grpXfrm.hEmu / chExtH : 1;
  return {
    xEmu: grpXfrm.xEmu + (child.xEmu - chOffX) * scaleX,
    yEmu: grpXfrm.yEmu + (child.yEmu - chOffY) * scaleY,
    wEmu: child.wEmu * scaleX,
    hEmu: child.hEmu * scaleY,
    rotDeg: (child.rotDeg + grpXfrm.rotDeg) % 360,
    flipH: child.flipH !== grpXfrm.flipH,
    flipV: child.flipV !== grpXfrm.flipV,
  };
}

async function parseSpTreeElements(
  spTree: Element | undefined,
  rels: Record<string, { target: string; type: string }>,
  zip: JSZip,
  theme: ThemeData,
  clrMap: Record<string, string>,
  placeholders: Record<string, PlaceholderDefaults>,
  txStyles: MasterTxStyles,
  slideWidthEmu: number,
  slideHeightEmu: number,
  skipPlaceholders: boolean,
  groupTransform?: {
    grpXfrm: VisualTransform;
    chOffX: number;
    chOffY: number;
    chExtW: number;
    chExtH: number;
  }
): Promise<VisualElement[]> {
  if (!spTree) return [];
  const elements: VisualElement[] = [];

  const defaultTextColor = hexToRgba(theme.colors[clrMap.tx1 || "dk1"] || "#1E293B");

  for (const node of getDirectChildren(spTree)) {
    const tag = getLocalName(node);

    // ── Shape / TextBox (<p:sp> or <p:cxnSp>) ──
    if (tag === "sp" || tag === "cxnSp") {
      const ph = getTags(node, "ph")[0];
      if (skipPlaceholders && ph) continue;

      const phType = getAttr(ph, "type");
      const phIdx = getAttr(ph, "idx");
      const phDef =
        (phType && phIdx ? placeholders[`${phType}:${phIdx}`] : undefined) ||
        (phType ? placeholders[`type:${phType}`] : undefined) ||
        (phIdx ? placeholders[`idx:${phIdx}`] : undefined);

      const spPr = getFirstDirectChild(node, "spPr") || getTags(node, "spPr")[0];
      let xfrm = parseTransform(spPr) || phDef?.xfrm;

      // Fallback box for title/body shapes with missing xfrm
      if (!xfrm) {
        const txBodyCheck = getFirstDirectChild(node, "txBody") || getTags(node, "txBody")[0];
        if (!txBodyCheck || getTags(txBodyCheck, "t").length === 0) continue;
        const isTitle = phType === "title" || phType === "ctrTitle";
        xfrm = isTitle
          ? {
              xEmu: slideWidthEmu * 0.06,
              yEmu: slideHeightEmu * 0.06,
              wEmu: slideWidthEmu * 0.88,
              hEmu: slideHeightEmu * 0.16,
              rotDeg: 0,
              flipH: false,
              flipV: false,
            }
          : {
              xEmu: slideWidthEmu * 0.06,
              yEmu: slideHeightEmu * 0.24,
              wEmu: slideWidthEmu * 0.88,
              hEmu: slideHeightEmu * 0.68,
              rotDeg: 0,
              flipH: false,
              flipV: false,
            };
      }

      if (groupTransform) {
        xfrm = mapChildTransform(
          xfrm,
          groupTransform.grpXfrm,
          groupTransform.chOffX,
          groupTransform.chOffY,
          groupTransform.chExtW,
          groupTransform.chExtH
        );
      }

      const prstGeom = spPr ? getFirstDirectChild(spPr, "prstGeom") : undefined;
      const geom = tag === "cxnSp" ? "line" : getAttr(prstGeom, "prst") || "rect";

      let roundRadiusRatio: number | undefined;
      if (geom === "roundRect" && prstGeom) {
        const gd = getTags(prstGeom, "gd")[0];
        const fmla = getAttr(gd, "fmla");
        const m = fmla.match(/val\s+(\d+)/);
        if (m) roundRadiusRatio = parseInt(m[1], 10) / 100000;
      }

      // Fill: spPr fill -> style fillRef -> none
      let fill: VisualFill = (await resolveFill(spPr, rels, zip, theme, clrMap)) || { type: "none" };
      if (fill.type === "none" && !getFirstDirectChild(spPr || node, "noFill")) {
        const styleEl = getFirstDirectChild(node, "style");
        const fillRef = styleEl ? getFirstDirectChild(styleEl, "fillRef") : undefined;
        const idxVal = parseInt(getAttr(fillRef, "idx") || "0", 10);
        if (fillRef && idxVal > 0) {
          const refColor = resolveColorNode(fillRef, theme, clrMap);
          if (refColor) fill = { type: "solid", color: refColor };
        }
      }

      let stroke = resolveStroke(spPr, theme, clrMap);
      if (!stroke && !getFirstDirectChild(getFirstDirectChild(spPr || node, "ln") || node, "noFill")) {
        const styleEl = getFirstDirectChild(node, "style");
        const lnRef = styleEl ? getFirstDirectChild(styleEl, "lnRef") : undefined;
        const idxVal = parseInt(getAttr(lnRef, "idx") || "0", 10);
        if (lnRef && idxVal > 0) {
          const refColor = resolveColorNode(lnRef, theme, clrMap);
          if (refColor) stroke = { color: refColor, widthPt: 1 };
        }
      }

      // Font color default (also check <p:style><a:fontRef>)
      let shapeFontColor = phDef?.defaultColor || defaultTextColor;
      const styleEl = getFirstDirectChild(node, "style");
      const fontRef = styleEl ? getFirstDirectChild(styleEl, "fontRef") : undefined;
      if (fontRef) {
        const refFontCol = resolveColorNode(fontRef, theme, clrMap);
        if (refFontCol) shapeFontColor = refFontCol;
      }

      const txBody = getFirstDirectChild(node, "txBody") || getTags(node, "txBody")[0];
      const bodyPr = txBody ? getFirstDirectChild(txBody, "bodyPr") : undefined;
      const anchorAttr = getAttr(bodyPr, "anchor");
      const anchor: "top" | "middle" | "bottom" =
        anchorAttr === "ctr"
          ? "middle"
          : anchorAttr === "b"
          ? "bottom"
          : anchorAttr === "t"
          ? "top"
          : phDef?.anchor || (fill.type !== "none" && !ph ? "middle" : "top");

      const lIns = parseInt(getAttr(bodyPr, "lIns") || "91440", 10) / EMU_PER_PT;
      const tIns = parseInt(getAttr(bodyPr, "tIns") || "45720", 10) / EMU_PER_PT;
      const rIns = parseInt(getAttr(bodyPr, "rIns") || "91440", 10) / EMU_PER_PT;
      const bIns = parseInt(getAttr(bodyPr, "bIns") || "45720", 10) / EMU_PER_PT;

      const normAutofit = bodyPr ? getFirstDirectChild(bodyPr, "normAutofit") : undefined;
      const fontScaleRaw = normAutofit ? parseInt(getAttr(normAutofit, "fontScale") || "100000", 10) : 100000;
      const fontScale = !Number.isNaN(fontScaleRaw) && fontScaleRaw > 10000 ? fontScaleRaw / 100000 : 1;
      const lnRedRaw = normAutofit ? parseInt(getAttr(normAutofit, "lnSpcReduction") || "0", 10) : 0;
      const lnSpcReduction = !Number.isNaN(lnRedRaw) && lnRedRaw > 0 ? Math.min(0.4, lnRedRaw / 100000) : 0;

      const isTitle = phType === "title" || phType === "ctrTitle";
      const isSubTitle = phType === "subTitle";
      const isBodyPh = Boolean(ph && !isTitle);
      const baseMasterLevels = isTitle
        ? txStyles.titleLevels
        : isBodyPh
        ? txStyles.bodyLevels
        : txStyles.otherLevels;
      const inheritedLevels = mergeLevelMaps(baseMasterLevels, phDef?.levels);

      const paragraphs = parseParagraphs(txBody, theme, clrMap, {
        fontSizePt:
          inheritedLevels[0]?.fontSizePt ||
          phDef?.defaultFontSizePt ||
          (isTitle ? 40 : isSubTitle ? 22 : isBodyPh ? 24 : 18),
        bold: inheritedLevels[0]?.bold ?? phDef?.defaultBold ?? isTitle,
        color: inheritedLevels[0]?.color || shapeFontColor,
        align: inheritedLevels[0]?.align || phDef?.defaultAlign || (phType === "ctrTitle" ? "center" : "left"),
        inheritedLevels,
        fontScale,
        lnSpcReduction,
      });

      if (fill.type === "none" && !stroke && paragraphs.length === 0) continue;

      elements.push({
        kind: "shape",
        xfrm,
        geom,
        roundRadiusRatio,
        fill,
        stroke,
        anchor,
        insetsPt: { left: lIns, top: tIns, right: rIns, bottom: bIns },
        paragraphs,
      });
    }

    // ── Image (<p:pic>) ──
    else if (tag === "pic") {
      const spPr = getFirstDirectChild(node, "spPr") || getTags(node, "spPr")[0];
      let xfrm = parseTransform(spPr);
      if (!xfrm || xfrm.wEmu <= 0 || xfrm.hEmu <= 0) continue;
      if (groupTransform) {
        xfrm = mapChildTransform(
          xfrm,
          groupTransform.grpXfrm,
          groupTransform.chOffX,
          groupTransform.chOffY,
          groupTransform.chExtW,
          groupTransform.chExtH
        );
      }

      const blip = getTags(node, "blip")[0];
      const embedId = getAttr(blip, "embed");
      const rel = rels[embedId];
      if (!rel) continue;

      const img = await loadImageFromZip(zip, rel.target);
      if (!img) continue;

      const srcRectEl = getTags(node, "srcRect")[0];
      let crop: { l: number; t: number; r: number; b: number } | undefined;
      if (srcRectEl) {
        const l = (parseInt(getAttr(srcRectEl, "l") || "0", 10) || 0) / 100000;
        const t = (parseInt(srcRectEl ? getAttr(srcRectEl, "t") || "0" : "0", 10) || 0) / 100000;
        const r = (parseInt(getAttr(srcRectEl, "r") || "0", 10) || 0) / 100000;
        const b = (parseInt(getAttr(srcRectEl, "b") || "0", 10) || 0) / 100000;
        if (l > 0 || t > 0 || r > 0 || b > 0) {
          crop = { l, t, r, b };
        }
      }

      elements.push({
        kind: "image",
        xfrm,
        dataUrl: img.dataUrl,
        mimeType: img.mimeType,
        pdfFormat: img.pdfFormat,
        crop,
        stroke: resolveStroke(spPr, theme, clrMap),
      });
    }

    // ── Table (<p:graphicFrame> -> <a:tbl>) ──
    else if (tag === "graphicFrame") {
      const tbl = getTags(node, "tbl")[0];
      if (!tbl) continue;
      let xfrm = parseTransform(node);
      if (!xfrm || xfrm.wEmu <= 0 || xfrm.hEmu <= 0) continue;
      if (groupTransform) {
        xfrm = mapChildTransform(
          xfrm,
          groupTransform.grpXfrm,
          groupTransform.chOffX,
          groupTransform.chOffY,
          groupTransform.chExtW,
          groupTransform.chExtH
        );
      }

      const colWidthsEmu = getTags(tbl, "gridCol").map(
        (c) => parseInt(getAttr(c, "w") || "0", 10) || xfrm!.wEmu / 3
      );
      const rows: Extract<VisualElement, { kind: "table" }>["rows"] = [];

      for (const tr of getDirectChildren(tbl, "tr")) {
        const heightEmu = parseInt(getAttr(tr, "h") || "370840", 10);
        const cells: Extract<VisualElement, { kind: "table" }>["rows"][number]["cells"] = [];

        for (const tc of getDirectChildren(tr, "tc")) {
          const tcPr = getFirstDirectChild(tc, "tcPr");
          const fill = (await resolveFill(tcPr, rels, zip, theme, clrMap)) || { type: "none" };
          const lnB = tcPr ? getFirstDirectChild(tcPr, "lnB") : undefined;
          const borderColor = lnB
            ? resolveColorNode(getFirstDirectChild(lnB, "solidFill"), theme, clrMap)
            : undefined;
          const anchorAttr = getAttr(tcPr, "anchor");
          const anchor: "top" | "middle" | "bottom" =
            anchorAttr === "ctr" ? "middle" : anchorAttr === "b" ? "bottom" : "top";

          const txBody = getFirstDirectChild(tc, "txBody");
          const paragraphs = parseParagraphs(txBody, theme, clrMap, {
            fontSizePt: 13,
            bold: false,
            color: defaultTextColor,
            align: "left",
          });

          cells.push({
            fill,
            borderColor,
            anchor,
            gridSpan: parseInt(getAttr(tc, "gridSpan") || "1", 10) || 1,
            rowSpan: parseInt(getAttr(tc, "rowSpan") || "1", 10) || 1,
            hMerge: getAttr(tc, "hMerge") === "1",
            vMerge: getAttr(tc, "vMerge") === "1",
            paragraphs,
          });
        }
        rows.push({ heightEmu, cells });
      }

      elements.push({
        kind: "table",
        xfrm,
        colWidthsEmu,
        rows,
      });
    }

    // ── Grouped Shapes (<p:grpSp>) ──
    else if (tag === "grpSp") {
      const grpSpPr = getFirstDirectChild(node, "grpSpPr") || getTags(node, "grpSpPr")[0];
      let grpXfrm = parseTransform(grpSpPr);
      if (!grpXfrm) continue;
      if (groupTransform) {
        grpXfrm = mapChildTransform(
          grpXfrm,
          groupTransform.grpXfrm,
          groupTransform.chOffX,
          groupTransform.chOffY,
          groupTransform.chExtW,
          groupTransform.chExtH
        );
      }
      const xfrmEl = grpSpPr ? getFirstDirectChild(grpSpPr, "xfrm") : undefined;
      const chOff = xfrmEl ? getFirstDirectChild(xfrmEl, "chOff") : undefined;
      const chExt = xfrmEl ? getFirstDirectChild(xfrmEl, "chExt") : undefined;
      const chOffX = parseInt(getAttr(chOff, "x") || "0", 10);
      const chOffY = parseInt(getAttr(chOff, "y") || "0", 10);
      const chExtW = parseInt(getAttr(chExt, "cx") || String(grpXfrm.wEmu), 10);
      const chExtH = parseInt(getAttr(chExt, "cy") || String(grpXfrm.hEmu), 10);

      const children = await parseSpTreeElements(
        node,
        rels,
        zip,
        theme,
        clrMap,
        placeholders,
        txStyles,
        slideWidthEmu,
        slideHeightEmu,
        skipPlaceholders,
        { grpXfrm, chOffX, chOffY, chExtW, chExtH }
      );
      elements.push(...children);
    }
  }

  return elements;
}

export async function parsePptxVisual(file: File): Promise<VisualPresentation> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const domParser = new DOMParser();

  // 1. Slide dimensions
  let widthEmu = 12192000; // Default 16:9 widescreen (13.333 in)
  let heightEmu = 6858000; // 7.5 in
  const presXmlFile = zip.file("ppt/presentation.xml");
  if (presXmlFile) {
    try {
      const presDoc = domParser.parseFromString(await presXmlFile.async("text"), "text/xml");
      const sldSz = getTags(presDoc, "sldSz")[0];
      if (sldSz) {
        const cx = parseInt(getAttr(sldSz, "cx") || "0", 10);
        const cy = parseInt(getAttr(sldSz, "cy") || "0", 10);
        if (cx > 1_000_000 && cy > 1_000_000) {
          widthEmu = cx;
          heightEmu = cy;
        }
      }
    } catch {
      // keep default
    }
  }

  const widthPt = Math.max(144, Math.min(2000, Math.round((widthEmu / EMU_PER_PT) * 100) / 100));
  const heightPt = Math.max(144, Math.min(2000, Math.round((heightEmu / EMU_PER_PT) * 100) / 100));
  const widthMm = Math.max(50, Math.min(700, Math.round((widthEmu / EMU_PER_MM) * 100) / 100));
  const heightMm = Math.max(50, Math.min(700, Math.round((heightEmu / EMU_PER_MM) * 100) / 100));
  const orientation: "landscape" | "portrait" = widthPt >= heightPt ? "landscape" : "portrait";

  // 2. Discover slides in numeric order
  const slideRegex = /^ppt\/slides\/slide(\d+)\.xml$/i;
  const slidePaths = Object.keys(zip.files)
    .filter((p) => slideRegex.test(p))
    .sort((a, b) => {
      const na = parseInt(a.match(slideRegex)?.[1] || "0", 10);
      const nb = parseInt(b.match(slideRegex)?.[1] || "0", 10);
      return na - nb;
    });

  // Cache masters, themes & layouts so multi-slide decks parse fast
  const masterCache: Record<
    string,
    {
      theme: ThemeData;
      clrMap: Record<string, string>;
      background?: VisualFill;
      placeholders: Record<string, PlaceholderDefaults>;
      txStyles: MasterTxStyles;
      decorativeElements: VisualElement[];
    }
  > = {};

  const layoutCache: Record<
    string,
    {
      masterPath: string;
      background?: VisualFill;
      placeholders: Record<string, PlaceholderDefaults>;
      decorativeElements: VisualElement[];
    }
  > = {};

  const defaultTheme = await parseTheme(zip, domParser, "ppt/theme/theme1.xml");

  const getMaster = async (masterPath: string) => {
    if (masterCache[masterPath]) return masterCache[masterPath];
    const mRels = await parseRels(zip, domParser, masterPath);
    const themeRel = Object.values(mRels).find((r) => r.type.toLowerCase().includes("theme"));
    const theme = themeRel
      ? await parseTheme(zip, domParser, themeRel.target)
      : defaultTheme;

    const clrMap: Record<string, string> = { ...DEFAULT_COLOR_MAP };
    let background: VisualFill | undefined;
    let placeholders: Record<string, PlaceholderDefaults> = {};
    let txStyles: MasterTxStyles = { titleLevels: {}, bodyLevels: {}, otherLevels: {} };
    let decorativeElements: VisualElement[] = [];

    const mFile = zip.file(masterPath);
    if (mFile) {
      const mDoc = domParser.parseFromString(await mFile.async("text"), "text/xml");
      const clrMapEl = getTags(mDoc, "clrMap")[0];
      if (clrMapEl) {
        for (const key of Object.keys(DEFAULT_COLOR_MAP)) {
          const v = getAttr(clrMapEl, key);
          if (v) clrMap[key] = v;
        }
      }
      background = await parseBackground(mDoc, mRels, zip, theme, clrMap);
      txStyles = parseMasterTxStyles(mDoc, theme, clrMap);
      placeholders = collectPlaceholders(mDoc, theme, clrMap);
      const spTree = getTags(mDoc, "spTree")[0];
      decorativeElements = await parseSpTreeElements(
        spTree,
        mRels,
        zip,
        theme,
        clrMap,
        placeholders,
        txStyles,
        widthEmu,
        heightEmu,
        true
      );
    }

    masterCache[masterPath] = { theme, clrMap, background, placeholders, txStyles, decorativeElements };
    return masterCache[masterPath];
  };

  const getLayout = async (layoutPath: string) => {
    if (layoutCache[layoutPath]) return layoutCache[layoutPath];
    const lRels = await parseRels(zip, domParser, layoutPath);
    const masterRel = Object.values(lRels).find((r) =>
      r.type.toLowerCase().includes("slidemaster")
    );
    const masterPath = masterRel?.target || "ppt/slideMasters/slideMaster1.xml";
    const master = await getMaster(masterPath);

    let background: VisualFill | undefined;
    const placeholders: Record<string, PlaceholderDefaults> = { ...master.placeholders };
    let decorativeElements: VisualElement[] = [];

    const lFile = zip.file(layoutPath);
    if (lFile) {
      const lDoc = domParser.parseFromString(await lFile.async("text"), "text/xml");
      background = await parseBackground(lDoc, lRels, zip, master.theme, master.clrMap);
      const layoutPhs = collectPlaceholders(lDoc, master.theme, master.clrMap);
      for (const [k, lPh] of Object.entries(layoutPhs)) {
        const mPh = placeholders[k];
        placeholders[k] = {
          xfrm: lPh.xfrm || mPh?.xfrm,
          anchor: lPh.anchor || mPh?.anchor,
          defaultFontSizePt: lPh.defaultFontSizePt ?? mPh?.defaultFontSizePt,
          defaultBold: lPh.defaultBold ?? mPh?.defaultBold,
          defaultColor: lPh.defaultColor || mPh?.defaultColor,
          defaultAlign: lPh.defaultAlign || mPh?.defaultAlign,
          levels: mergeLevelMaps(mPh?.levels, lPh.levels),
        };
      }
      const spTree = getTags(lDoc, "spTree")[0];
      decorativeElements = await parseSpTreeElements(
        spTree,
        lRels,
        zip,
        master.theme,
        master.clrMap,
        placeholders,
        master.txStyles,
        widthEmu,
        heightEmu,
        true
      );
    }

    layoutCache[layoutPath] = { masterPath, background, placeholders, decorativeElements };
    return layoutCache[layoutPath];
  };

  const slides: VisualSlide[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;

    const sRels = await parseRels(zip, domParser, slidePath);
    const layoutRel = Object.values(sRels).find((r) =>
      r.type.toLowerCase().includes("slidelayout")
    );

    const layout = layoutRel ? await getLayout(layoutRel.target) : null;
    const master = layout
      ? await getMaster(layout.masterPath)
      : await getMaster("ppt/slideMasters/slideMaster1.xml");

    const sDoc = domParser.parseFromString(await slideFile.async("text"), "text/xml");
    const sldEl = getTags(sDoc, "sld")[0];
    const showMasterSp = getAttr(sldEl, "showMasterSp") !== "0";

    const slideBg = await parseBackground(sDoc, sRels, zip, master.theme, master.clrMap);
    const fallbackBgHex = master.theme.colors[master.clrMap.bg1 || "lt1"] || "#FFFFFF";
    const background: VisualFill =
      slideBg ||
      layout?.background ||
      master.background || { type: "solid", color: hexToRgba(fallbackBgHex) };

    const placeholders = layout?.placeholders || master.placeholders;
    const spTree = getTags(sDoc, "spTree")[0];
    const slideElements = await parseSpTreeElements(
      spTree,
      sRels,
      zip,
      master.theme,
      master.clrMap,
      placeholders,
      master.txStyles,
      widthEmu,
      heightEmu,
      false
    );

    const combinedElements: VisualElement[] = [
      ...(showMasterSp ? master.decorativeElements : []),
      ...(showMasterSp && layout ? layout.decorativeElements : []),
      ...slideElements,
    ];

    slides.push({
      slideNumber: i + 1,
      widthEmu,
      heightEmu,
      widthPt,
      heightPt,
      widthMm,
      heightMm,
      orientation,
      background,
      elements: combinedElements,
    });
  }

  return {
    widthEmu,
    heightEmu,
    widthPt,
    heightPt,
    widthMm,
    heightMm,
    orientation,
    slides,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. High-DPI HTML5 Canvas 2D Visual Renderer (Browser)
// ─────────────────────────────────────────────────────────────────────────────

function loadHtmlImage(dataUrl: string): Promise<HTMLImageElement | null> {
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

function createCanvasGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angleDeg: number,
  stops: Array<{ pos: number; color: RgbaColor }>
): CanvasGradient {
  const rad = (angleDeg * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const halfLen = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
  const dx = Math.cos(rad) * halfLen;
  const dy = Math.sin(rad) * halfLen;
  const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  for (const s of stops) {
    grad.addColorStop(s.pos, s.color.css);
  }
  return grad;
}

function traceShapePath(
  ctx: CanvasRenderingContext2D,
  geom: string,
  x: number,
  y: number,
  w: number,
  h: number,
  roundRadiusRatio?: number
) {
  ctx.beginPath();
  if (geom === "ellipse" || geom === "oval") {
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
  } else if (geom === "roundRect" || geom === "snip1Rect" || geom === "round2SameRect") {
    const ratio = roundRadiusRatio ?? 0.14;
    const r = Math.min(w, h) * Math.max(0, Math.min(0.5, ratio));
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  } else if (geom === "triangle") {
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  } else if (geom === "rtTriangle") {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  } else if (geom === "diamond") {
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + h / 2);
    ctx.closePath();
  } else if (geom === "rightArrow") {
    const headW = Math.min(w * 0.4, h * 0.7);
    const shaftH = h * 0.5;
    const sy = y + (h - shaftH) / 2;
    ctx.moveTo(x, sy);
    ctx.lineTo(x + w - headW, sy);
    ctx.lineTo(x + w - headW, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w - headW, y + h);
    ctx.lineTo(x + w - headW, sy + shaftH);
    ctx.lineTo(x, sy + shaftH);
    ctx.closePath();
  } else if (geom === "leftArrow") {
    const headW = Math.min(w * 0.4, h * 0.7);
    const shaftH = h * 0.5;
    const sy = y + (h - shaftH) / 2;
    ctx.moveTo(x + w, sy);
    ctx.lineTo(x + headW, sy);
    ctx.lineTo(x + headW, y);
    ctx.lineTo(x, y + h / 2);
    ctx.lineTo(x + headW, y + h);
    ctx.lineTo(x + headW, sy + shaftH);
    ctx.lineTo(x + w, sy + shaftH);
    ctx.closePath();
  } else if (geom === "line" || geom === "straightConnector1") {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
  } else {
    ctx.rect(x, y, w, h);
  }
}

async function paintFill(
  ctx: CanvasRenderingContext2D,
  fill: VisualFill,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (fill.type === "none") return;
  if (fill.type === "solid") {
    ctx.fillStyle = fill.color.css;
    ctx.fill();
  } else if (fill.type === "gradient") {
    ctx.fillStyle = createCanvasGradient(ctx, x, y, w, h, fill.angleDeg, fill.stops);
    ctx.fill();
  } else if (fill.type === "image") {
    const img = await loadHtmlImage(fill.dataUrl);
    if (img) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(img, x, y, w, h);
      ctx.restore();
    }
  }
}

interface WrappedSegment {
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

interface WrappedLine {
  segments: WrappedSegment[];
  width: number;
  height: number;
  maxFontSizePx: number;
  align: "left" | "center" | "right" | "justify";
  indentPx: number;
}

function drawStyledParagraphs(
  ctx: CanvasRenderingContext2D,
  paragraphs: VisualParagraph[],
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  anchor: "top" | "middle" | "bottom",
  ptToPx: number
) {
  if (paragraphs.length === 0 || boxW <= 4 || boxH <= 4) return;

  const lines: WrappedLine[] = [];

  for (const para of paragraphs) {
    const indentPx = para.level * 18 * ptToPx * 0.75;
    const maxLineW = Math.max(20, boxW - indentPx);

    // Flatten runs into tokens preserving whitespace & explicit newlines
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

    if (para.bullet && para.runs.length > 0) {
      const firstRun = para.runs[0];
      const fPx = Math.max(8, firstRun.fontSizePt * ptToPx);
      const font = `${firstRun.italic ? "italic " : ""}${firstRun.bold ? "700 " : "400 "}${fPx}px "${firstRun.fontFamily}", system-ui, "Segoe UI", Arial, sans-serif`;
      tokens.push({
        text: `${para.bullet} `,
        font,
        fontSizePx: fPx,
        baseFontSizePx: fPx,
        color: firstRun.color.css,
        underline: false,
        strike: false,
      });
    }

    for (const run of para.runs) {
      if (run.text === "\n") {
        const basePx = Math.max(8, run.fontSizePt * ptToPx);
        tokens.push({
          text: "",
          font: "",
          fontSizePx: basePx,
          baseFontSizePx: basePx,
          color: run.color.css,
          underline: false,
          strike: false,
          isBreak: true,
        });
        continue;
      }
      const basePx = Math.max(8, run.fontSizePt * ptToPx);
      const fPx = run.script ? Math.max(6, basePx * 0.65) : basePx;
      const font = `${run.italic ? "italic " : ""}${run.bold ? "700 " : "400 "}${fPx}px "${run.fontFamily}", system-ui, "Segoe UI", Arial, sans-serif`;
      const parts = run.text.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        tokens.push({
          text: part,
          font,
          fontSizePx: fPx,
          baseFontSizePx: basePx,
          color: run.color.css,
          underline: run.underline,
          strike: run.strike,
          script: run.script,
        });
      }
    }

    let curSegs: WrappedSegment[] = [];
    let curW = 0;
    let curMaxFont = 12 * ptToPx;

    const flushLine = (extraAfterPx = 0) => {
      if (curSegs.length === 0) return;
      const lineH = para.lineSpacingPt
        ? para.lineSpacingPt * ptToPx
        : curMaxFont * para.lineSpacingMult;
      lines.push({
        segments: curSegs,
        width: curW,
        height: lineH + extraAfterPx,
        maxFontSizePx: curMaxFont,
        align: para.align,
        indentPx,
      });
      curSegs = [];
      curW = 0;
      curMaxFont = 12 * ptToPx;
    };

    for (const tok of tokens) {
      if (tok.isBreak) {
        flushLine(0);
        continue;
      }
      ctx.font = tok.font;
      const w = ctx.measureText(tok.text).width;
      if (curSegs.length > 0 && curW + w > maxLineW && tok.text.trim() !== "") {
        flushLine(0);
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

    flushLine(para.spaceAfterPt * ptToPx);
  }

  const totalTextHeight = lines.reduce((acc, l) => acc + l.height, 0);
  let y = boxY;
  if (anchor === "middle") {
    y = boxY + Math.max(0, (boxH - totalTextHeight) / 2);
  } else if (anchor === "bottom") {
    y = boxY + Math.max(0, boxH - totalTextHeight);
  }

  ctx.save();
  ctx.textBaseline = "top";
  for (const line of lines) {
    if (y > boxY + boxH + line.maxFontSizePx) break;
    let x = boxX + line.indentPx;
    if (line.align === "center") {
      x = boxX + line.indentPx + Math.max(0, (boxW - line.indentPx - line.width) / 2);
    } else if (line.align === "right") {
      x = boxX + Math.max(line.indentPx, boxW - line.width);
    }

    for (const seg of line.segments) {
      ctx.font = seg.font;
      ctx.fillStyle = seg.color;
      let yOffset = (line.maxFontSizePx - seg.baseFontSizePx) * 0.8;
      if (seg.script === "super") yOffset -= seg.baseFontSizePx * 0.12;
      else if (seg.script === "sub") yOffset += seg.baseFontSizePx * 0.38;
      ctx.fillText(seg.text, x, y + yOffset);
      if (seg.underline) {
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = Math.max(1, seg.fontSizePx * 0.06);
        ctx.beginPath();
        ctx.moveTo(x, y + yOffset + seg.fontSizePx * 1.05);
        ctx.lineTo(x + seg.width, y + yOffset + seg.fontSizePx * 1.05);
        ctx.stroke();
      }
      if (seg.strike) {
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = Math.max(1, seg.fontSizePx * 0.06);
        ctx.beginPath();
        ctx.moveTo(x, y + yOffset + seg.fontSizePx * 0.55);
        ctx.lineTo(x + seg.width, y + yOffset + seg.fontSizePx * 0.55);
        ctx.stroke();
      }
      x += seg.width;
    }
    y += line.height;
  }
  ctx.restore();
}

export async function renderVisualSlideToCanvasDataUrl(
  slide: VisualSlide
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // High-DPI canvas preserving exact aspect ratio (max 1920px on longest edge)
  const maxDim = 1920;
  const aspect = slide.widthEmu / slide.heightEmu;
  const canvasW = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
  const canvasH = aspect >= 1 ? Math.round(maxDim / aspect) : maxDim;
  canvas.width = canvasW;
  canvas.height = canvasH;

  const emuToX = canvasW / slide.widthEmu;
  const emuToY = canvasH / slide.heightEmu;
  const ptToPx = EMU_PER_PT * emuToX;

  // 1. Slide background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvasW, canvasH);
  await paintFill(ctx, slide.background, 0, 0, canvasW, canvasH);
  ctx.restore();

  // 2. Render all elements in exact z-order
  for (const el of slide.elements) {
    const x = el.xfrm.xEmu * emuToX;
    const y = el.xfrm.yEmu * emuToY;
    const w = el.xfrm.wEmu * emuToX;
    const h = el.xfrm.hEmu * emuToY;

    ctx.save();
    if (el.xfrm.rotDeg || el.xfrm.flipH || el.xfrm.flipV) {
      ctx.translate(x + w / 2, y + h / 2);
      if (el.xfrm.rotDeg) ctx.rotate((el.xfrm.rotDeg * Math.PI) / 180);
      if (el.xfrm.flipH || el.xfrm.flipV) {
        ctx.scale(el.xfrm.flipH ? -1 : 1, el.xfrm.flipV ? -1 : 1);
      }
      ctx.translate(-(x + w / 2), -(y + h / 2));
    }

    if (el.kind === "shape") {
      traceShapePath(ctx, el.geom, x, y, w, h, el.roundRadiusRatio);
      if (el.geom !== "line" && el.geom !== "straightConnector1") {
        await paintFill(ctx, el.fill, x, y, w, h);
      }
      if (el.stroke) {
        ctx.strokeStyle = el.stroke.color.css;
        ctx.lineWidth = Math.max(1, el.stroke.widthPt * ptToPx);
        if (el.stroke.dashed) ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (el.paragraphs.length > 0) {
        const padL = el.insetsPt.left * ptToPx;
        const padT = el.insetsPt.top * ptToPx;
        const padR = el.insetsPt.right * ptToPx;
        const padB = el.insetsPt.bottom * ptToPx;
        drawStyledParagraphs(
          ctx,
          el.paragraphs,
          x + padL,
          y + padT,
          Math.max(10, w - padL - padR),
          Math.max(10, h - padT - padB),
          el.anchor,
          ptToPx
        );
      }
    } else if (el.kind === "image") {
      const img = await loadHtmlImage(el.dataUrl);
      if (img) {
        const iw = img.naturalWidth || img.width || 1;
        const ih = img.naturalHeight || img.height || 1;
        if (el.crop) {
          const sx = Math.max(0, Math.min(iw - 1, el.crop.l * iw));
          const sy = Math.max(0, Math.min(ih - 1, el.crop.t * ih));
          const sw = Math.max(1, iw * (1 - el.crop.l - el.crop.r));
          const sh = Math.max(1, ih * (1 - el.crop.t - el.crop.b));
          ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
        } else {
          ctx.drawImage(img, x, y, w, h);
        }
      }
      if (el.stroke) {
        ctx.strokeStyle = el.stroke.color.css;
        ctx.lineWidth = Math.max(1, el.stroke.widthPt * ptToPx);
        ctx.strokeRect(x, y, w, h);
      }
    } else if (el.kind === "table") {
      const totalColEmu = el.colWidthsEmu.reduce((a, b) => a + b, 0) || el.xfrm.wEmu;
      const colWidthsPx = el.colWidthsEmu.map((cw) => (cw / totalColEmu) * w);
      const totalRowEmu = el.rows.reduce((a, r) => a + r.heightEmu, 0) || el.xfrm.hEmu;
      let rowY = y;

      for (const row of el.rows) {
        const rowH = Math.max(24, (row.heightEmu / totalRowEmu) * h);
        let colX = x;
        for (let c = 0; c < row.cells.length; c++) {
          const cell = row.cells[c];
          const cw = colWidthsPx[c] || w / Math.max(1, row.cells.length);
          if (!cell.hMerge && !cell.vMerge) {
            let spanW = cw;
            for (let s = 1; s < cell.gridSpan && c + s < colWidthsPx.length; s++) {
              spanW += colWidthsPx[c + s];
            }
            ctx.beginPath();
            ctx.rect(colX, rowY, spanW, rowH);
            await paintFill(ctx, cell.fill, colX, rowY, spanW, rowH);
            ctx.strokeStyle = cell.borderColor?.css || "rgba(148, 163, 184, 0.5)";
            ctx.lineWidth = 1;
            ctx.stroke();

            const pad = 6 * ptToPx;
            drawStyledParagraphs(
              ctx,
              cell.paragraphs,
              colX + pad,
              rowY + pad * 0.6,
              Math.max(10, spanW - pad * 2),
              Math.max(10, rowH - pad * 1.2),
              cell.anchor,
              ptToPx
            );
          }
          colX += cw;
        }
        rowY += rowH;
      }
    }

    ctx.restore();
  }

  return canvas.toDataURL("image/jpeg", 0.94);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Vector jsPDF Fallback Renderer (Headless / Node / Canvas-unavailable)
// ─────────────────────────────────────────────────────────────────────────────

export function renderVisualSlideToJsPdf(pdf: jsPDF, slide: VisualSlide) {
  const { widthPt, heightPt, widthEmu, heightEmu } = slide;
  const emuToPtX = widthPt / widthEmu;
  const emuToPtY = heightPt / heightEmu;

  // 1. Background
  if (slide.background.type === "solid") {
    const c = slide.background.color;
    pdf.setFillColor(c.r, c.g, c.b);
    pdf.rect(0, 0, widthPt, heightPt, "F");
  } else if (slide.background.type === "gradient" && slide.background.stops.length > 0) {
    const c = slide.background.stops[0].color;
    pdf.setFillColor(c.r, c.g, c.b);
    pdf.rect(0, 0, widthPt, heightPt, "F");
  } else {
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, widthPt, heightPt, "F");
  }

  // 2. Elements in z-order
  for (const el of slide.elements) {
    const x = el.xfrm.xEmu * emuToPtX;
    const y = el.xfrm.yEmu * emuToPtY;
    const w = el.xfrm.wEmu * emuToPtX;
    const h = el.xfrm.hEmu * emuToPtY;

    if (el.kind === "shape") {
      let hasFill = false;
      if (el.fill.type === "solid") {
        pdf.setFillColor(el.fill.color.r, el.fill.color.g, el.fill.color.b);
        hasFill = true;
      } else if (el.fill.type === "gradient" && el.fill.stops.length > 0) {
        const c = el.fill.stops[0].color;
        pdf.setFillColor(c.r, c.g, c.b);
        hasFill = true;
      }
      if (el.stroke) {
        pdf.setDrawColor(el.stroke.color.r, el.stroke.color.g, el.stroke.color.b);
        pdf.setLineWidth(Math.max(0.5, el.stroke.widthPt));
      }
      const mode = hasFill && el.stroke ? "FD" : hasFill ? "F" : el.stroke ? "D" : "";
      if (mode) {
        if (el.geom === "ellipse") {
          pdf.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), mode);
        } else if (el.geom === "roundRect") {
          const r = Math.min(w, h) * (el.roundRadiusRatio ?? 0.12);
          pdf.roundedRect(x, y, w, h, r, r, mode);
        } else {
          pdf.rect(x, y, w, h, mode);
        }
      }

      if (el.paragraphs.length > 0) {
        let curY = y + Math.max(4, el.insetsPt.top);
        const padL = Math.max(4, el.insetsPt.left);
        const padR = Math.max(4, el.insetsPt.right);
        const maxW = Math.max(24, w - padL - padR);

        for (const para of el.paragraphs) {
          const fullText = normalizeForJsPdfWinAnsi(
            (para.bullet ? `${para.bullet} ` : "") + para.runs.map((r) => r.text).join("")
          );
          const cleaned = fullText.trim();
          if (!cleaned) continue;
          const firstRun = para.runs[0];
          const fontStyle =
            firstRun.bold && firstRun.italic
              ? "bolditalic"
              : firstRun.bold
              ? "bold"
              : firstRun.italic
              ? "italic"
              : "normal";
          pdf.setFont("helvetica", fontStyle);
          pdf.setFontSize(Math.max(7, Math.min(72, firstRun.fontSizePt)));
          pdf.setTextColor(firstRun.color.r, firstRun.color.g, firstRun.color.b);

          const lines = pdf.splitTextToSize(cleaned, maxW);
          const lineH = para.lineSpacingPt || firstRun.fontSizePt * para.lineSpacingMult;
          const textX =
            para.align === "center"
              ? x + w / 2
              : para.align === "right"
              ? x + w - padR
              : x + padL;
          const alignOpt =
            para.align === "center" ? "center" : para.align === "right" ? "right" : "left";

          pdf.text(lines, textX, curY + firstRun.fontSizePt * 0.85, { align: alignOpt });
          curY += lines.length * lineH + para.spaceAfterPt;
          if (curY > y + h) break;
        }
      }
    } else if (el.kind === "image" && el.pdfFormat) {
      try {
        pdf.addImage(el.dataUrl, el.pdfFormat, x, y, w, h, undefined, "FAST");
      } catch {
        // skip invalid image
      }
    } else if (el.kind === "table") {
      const totalColEmu = el.colWidthsEmu.reduce((a, b) => a + b, 0) || el.xfrm.wEmu;
      const colWidthsPt = el.colWidthsEmu.map((cw) => (cw / totalColEmu) * w);
      const totalRowEmu = el.rows.reduce((a, r) => a + r.heightEmu, 0) || el.xfrm.hEmu;
      let rowY = y;
      for (const row of el.rows) {
        const rowH = Math.max(16, (row.heightEmu / totalRowEmu) * h);
        let colX = x;
        for (let c = 0; c < row.cells.length; c++) {
          const cell = row.cells[c];
          const cw = colWidthsPt[c] || w / Math.max(1, row.cells.length);
          if (cell.fill.type === "solid") {
            pdf.setFillColor(cell.fill.color.r, cell.fill.color.g, cell.fill.color.b);
            pdf.rect(colX, rowY, cw, rowH, "F");
          }
          pdf.setDrawColor(148, 163, 184);
          pdf.setLineWidth(0.5);
          pdf.rect(colX, rowY, cw, rowH, "D");

          const text = normalizeForJsPdfWinAnsi(
            cell.paragraphs.map((p) => p.runs.map((r) => r.text).join("")).join(" ")
          ).trim();
          if (text) {
            const firstRun = cell.paragraphs[0]?.runs[0];
            const sz = firstRun?.fontSizePt || 11;
            pdf.setFont("helvetica", firstRun?.bold ? "bold" : "normal");
            pdf.setFontSize(Math.max(7, sz));
            if (firstRun) pdf.setTextColor(firstRun.color.r, firstRun.color.g, firstRun.color.b);
            const lines = pdf.splitTextToSize(text, Math.max(18, cw - 8));
            pdf.text(lines, colX + 4, rowY + sz + 2);
          }
          colX += cw;
        }
        rowY += rowH;
      }
    }
  }
}

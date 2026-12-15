// ─────────────────────────────────────────────────────────────────────────────
// Unicode Symbol Normalization, Wingdings/Symbol PUA Mapping & Image Dimensions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Adobe Symbol font encoding (0x20..0xFF or PUA 0xF020..0xF0FF -> Unicode)
 */
const SYMBOL_FONT_MAP: Record<number, string> = {
  0x22: "∀",
  0x24: "∃",
  0x27: "∋",
  0x2a: "∗",
  0x2d: "−",
  0x40: "≅",
  0x41: "Α",
  0x42: "Β",
  0x43: "Χ",
  0x44: "Δ",
  0x45: "Ε",
  0x46: "Φ",
  0x47: "Γ",
  0x48: "Η",
  0x49: "Ι",
  0x4a: "ϑ",
  0x4b: "Κ",
  0x4c: "Λ",
  0x4d: "Μ",
  0x4e: "Ν",
  0x4f: "Ο",
  0x50: "Π",
  0x51: "Θ",
  0x52: "Ρ",
  0x53: "Σ",
  0x54: "Τ",
  0x55: "Υ",
  0x56: "ς",
  0x57: "Ω",
  0x58: "Ξ",
  0x59: "Ψ",
  0x5a: "Ζ",
  0x5c: "∴",
  0x5e: "⊥",
  0x61: "α",
  0x62: "β",
  0x63: "χ",
  0x64: "δ",
  0x65: "ε",
  0x66: "φ",
  0x67: "γ",
  0x68: "η",
  0x69: "ι",
  0x6a: "ϕ",
  0x6b: "κ",
  0x6c: "λ",
  0x6d: "μ",
  0x6e: "ν",
  0x6f: "ο",
  0x70: "π",
  0x71: "θ",
  0x72: "ρ",
  0x73: "σ",
  0x74: "τ",
  0x75: "υ",
  0x76: "ϖ",
  0x77: "ω",
  0x78: "ξ",
  0x79: "ψ",
  0x7a: "ζ",
  0x7e: "∼",
  0xa0: "€",
  0xa2: "′",
  0xa3: "≤",
  0xa4: "⁄",
  0xa5: "∞",
  0xa6: "ƒ",
  0xa7: "♣",
  0xa8: "♦",
  0xa9: "♥",
  0xaa: "♠",
  0xab: "↔",
  0xac: "←",
  0xad: "↑",
  0xae: "→",
  0xaf: "↓",
  0xb0: "°",
  0xb1: "±",
  0xb2: "″",
  0xb3: "≥",
  0xb4: "×",
  0xb5: "∝",
  0xb6: "∂",
  0xb7: "•",
  0xb8: "÷",
  0xb9: "≠",
  0xba: "≡",
  0xbb: "≈",
  0xbc: "…",
  0xc0: "ℵ",
  0xc4: "⊗",
  0xc5: "⊕",
  0xc6: "∅",
  0xc7: "∩",
  0xc8: "∪",
  0xc9: "⊃",
  0xca: "⊇",
  0xcb: "⊄",
  0xcc: "⊂",
  0xcd: "⊆",
  0xce: "∈",
  0xcf: "∉",
  0xd0: "∠",
  0xd1: "∇",
  0xd2: "®",
  0xd3: "©",
  0xd4: "™",
  0xd5: "∏",
  0xd6: "√",
  0xd7: "⋅",
  0xd8: "¬",
  0xd9: "∧",
  0xda: "∨",
  0xdb: "⇔",
  0xdc: "⇐",
  0xdd: "⇑",
  0xde: "⇒",
  0xdf: "⇓",
  0xe0: "◊",
  0xe5: "∑",
  0xf2: "∫",
};

/**
 * Wingdings / Wingdings 2 / Wingdings 3 / Webdings common bullet & icon codepoints (low byte 0x20..0xFF)
 */
const WINGDINGS_MAP: Record<number, string> = {
  0x2a: "✉",
  0x28: "☎",
  0x3c: "💾",
  0x4a: "☺",
  0x4b: "😐",
  0x4c: "☹",
  0x6c: "●",
  0x6d: "❍",
  0x6e: "■",
  0x6f: "□",
  0x70: "□",
  0x71: "❑",
  0x72: "❒",
  0x73: "⧫",
  0x74: "⧫",
  0x75: "◆",
  0x76: "❖",
  0x77: "⬧",
  0x9e: "·",
  0x9f: "•",
  0xa1: "○",
  0xa2: "⭕",
  0xa4: "◉",
  0xa7: "▪",
  0xa8: "◻",
  0xab: "★",
  0xac: "✶",
  0xad: "✴",
  0xb2: "❖",
  0xb7: "•",
  0xd8: "➢",
  0xdc: "➲",
  0xdf: "←",
  0xe0: "➔",
  0xe1: "↑",
  0xe2: "↓",
  0xe7: "⬅",
  0xe8: "➔",
  0xe9: "⬆",
  0xea: "⬇",
  0xef: "⇦",
  0xf0: "⇨",
  0xf1: "⇧",
  0xf2: "⇩",
  0xf3: "⬄",
  0xfb: "✗",
  0xfc: "✓",
  0xfd: "☒",
  0xfe: "☑",
};

/**
 * Maps a single character or hex string (e.g. "\uF0FC", "F0FC", "F0B1", "00B1")
 * from Wingdings / Symbol / Private Use Area to a standard Unicode character.
 */
export function mapLegacySymbolCode(codeOrChar: string, fontHint = ""): string {
  if (!codeOrChar) return "";
  let codePoint: number;

  if (/^[0-9a-fA-F]{2,6}$/.test(codeOrChar.trim()) && codeOrChar.trim().length >= 2) {
    codePoint = parseInt(codeOrChar.trim(), 16);
  } else {
    codePoint = codeOrChar.codePointAt(0) ?? 0;
  }

  if (!codePoint) return codeOrChar;

  const fontLower = fontHint.toLowerCase();
  const isSymbolFont = fontLower === "symbol" || fontLower.includes("symbol");
  const isDingbatFont =
    fontLower.includes("wingdings") ||
    fontLower.includes("webdings") ||
    fontLower.includes("zapf") ||
    fontLower.includes("dingbats");

  const isPua = codePoint >= 0xf000 && codePoint <= 0xf0ff;
  const lowByte = codePoint & 0xff;

  if (isSymbolFont && (isPua || codePoint <= 0xff)) {
    return SYMBOL_FONT_MAP[lowByte] || WINGDINGS_MAP[lowByte] || "•";
  }

  if (isDingbatFont && (isPua || codePoint <= 0xff)) {
    return WINGDINGS_MAP[lowByte] || SYMBOL_FONT_MAP[lowByte] || "•";
  }

  if (isPua) {
    return WINGDINGS_MAP[lowByte] || SYMBOL_FONT_MAP[lowByte] || "•";
  }

  return String.fromCodePoint(codePoint);
}

/**
 * Replaces any Private Use Area (U+F000..U+F0FF) Wingdings/Symbol characters in a string
 * with real, universally supported Unicode symbols.
 */
export function replacePuaSymbols(text: string, fontHint = ""): string {
  if (!text) return "";
  if (!/[\uF000-\uF0FF]/.test(text)) return text;
  return text.replace(/[\uF000-\uF0FF]/g, (ch) => mapLegacySymbolCode(ch, fontHint));
}

/**
 * Converts >0xFF Unicode characters that jsPDF's built-in WinAnsi ("helvetica") font
 * cannot encode (and would otherwise truncate via charCode & 0xFF into garbage glyphs)
 * into clean, readable WinAnsi/ASCII equivalents.
 * Note: Only used by the headless/Node jsPDF fallback; the browser Canvas renderer
 * draws native Unicode glyphs directly!
 */
const WINANSI_FALLBACK_MAP: Record<string, string> = {
  "₹": "Rs.",
  "€": "EUR ",
  "₩": "KRW ",
  "₽": "RUB ",
  "₺": "TRY ",
  "₴": "UAH ",
  "₦": "NGN ",
  "₱": "PHP ",
  "₫": "VND ",
  "•": "\u00b7",
  "◦": "o",
  "▪": "\u00b7",
  "▫": "-",
  "●": "\u00b7",
  "○": "o",
  "■": "\u00b7",
  "□": "[ ]",
  "◆": "\u00b7",
  "❖": "\u00b7",
  "➢": "->",
  "➔": "->",
  "➜": "->",
  "→": "->",
  "←": "<-",
  "↔": "<->",
  "↑": "^",
  "↓": "v",
  "⇒": "=>",
  "⇐": "<=",
  "⇔": "<=>",
  "✓": "[v]",
  "✔": "[v]",
  "☑": "[v]",
  "✗": "[x]",
  "✘": "[x]",
  "☒": "[x]",
  "★": "*",
  "☆": "*",
  "≤": "<=",
  "≥": ">=",
  "≠": "!=",
  "≈": "~=",
  "≡": "==",
  "∞": "inf",
  "∑": "sum",
  "∏": "prod",
  "√": "sqrt",
  "∆": "delta ",
  "Δ": "Delta ",
  "π": "pi",
  "Ω": "Ohm",
  "α": "alpha",
  "β": "beta",
  "γ": "gamma",
  "θ": "theta",
  "λ": "lambda",
  "σ": "sigma",
  "−": "-",
  "–": "-",
  "—": "--",
  "―": "--",
  "‘": "'",
  "’": "'",
  "‚": ",",
  "“": '"',
  "”": '"',
  "„": '"',
  "…": "...",
  "™": "(TM)",
  "′": "'",
  "″": '"',
  "\u00a0": " ",
};

export function normalizeForJsPdfWinAnsi(input: string): string {
  if (!input) return "";
  const puaCleaned = replacePuaSymbols(input);
  let out = "";
  for (const ch of puaCleaned) {
    if (ch in WINANSI_FALLBACK_MAP) {
      out += WINANSI_FALLBACK_MAP[ch];
      continue;
    }
    const cp = ch.codePointAt(0) ?? 0;
    if (cp === 0x09) {
      out += "    ";
    } else if (cp === 0x0a || cp === 0x0d || (cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa1 && cp <= 0xff)) {
      out += ch;
    } else if (cp > 0xff) {
      // Decompose accented characters if possible (e.g. ā -> a)
      const decomposed = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
      if (decomposed && /^[\x20-\x7e\xa1-\xff]+$/.test(decomposed)) {
        out += decomposed;
      } else {
        out += "?";
      }
    }
  }
  return out;
}

/**
 * Reads exact native pixel dimensions (width, height) from PNG, JPEG, GIF, or WebP binary headers.
 */
export function readImageDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (!bytes || bytes.length < 16) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // 1. PNG: 89 50 4E 47 ... IHDR at offset 16..23 (uint32BE width, height)
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes.length >= 24
  ) {
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) return { width, height };
  }

  // 2. GIF: "GIF87a" / "GIF89a" -> offset 6..9 (uint16LE width, height)
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    const width = view.getUint16(6, true);
    const height = view.getUint16(8, true);
    if (width > 0 && height > 0) return { width, height };
  }

  // 3. WEBP: "RIFF"...."WEBP"
  if (
    bytes.length >= 30 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunkTag = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunkTag === "VP8 " && bytes.length >= 30) {
      const width = view.getUint16(26, true) & 0x3fff;
      const height = view.getUint16(28, true) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkTag === "VP8L" && bytes.length >= 25) {
      const bits = view.getUint32(21, true);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >>> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkTag === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    }
  }

  // 4. JPEG: FF D8 ... scan for SOF0..SOF15 markers (FF C0 .. FF CF, excluding C4/C8/CC)
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = bytes[offset + 1];
      if (marker === 0xff) {
        offset++;
        continue;
      }
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const segLen = view.getUint16(offset + 2, false);
      if (segLen < 2) break;
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc &&
        offset + 8 < bytes.length
      ) {
        const height = view.getUint16(offset + 5, false);
        const width = view.getUint16(offset + 7, false);
        if (width > 0 && height > 0) return { width, height };
      }
      offset += 2 + segLen;
    }
  }

  return null;
}

/**
 * Client-side crop / rotate / flip engine.
 *
 * Coordinates: crop rectangles are expressed in pixels of the *transformed* image
 * (after rotation and flips), i.e. exactly what the user sees in the editor.
 */

export type Rotation = 0 | 90 | 180 | 270;

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TransformState {
  rotation: Rotation;
  flipH: boolean;
  flipV: boolean;
}

export type CropOutputFormat = "jpg" | "png" | "webp";

export interface LoadedImage {
  image: HTMLImageElement;
  /** Object URL backing `image`; revoke with `releaseLoadedImage` when done. */
  objectUrl: string;
  width: number;
  height: number;
}

export interface AspectPreset {
  id: string;
  label: string;
  /** width / height, or null for free-form */
  ratio: number | null;
}

export const ASPECT_PRESETS: AspectPreset[] = [
  { id: "free", label: "Free", ratio: null },
  { id: "1:1", label: "Square 1:1", ratio: 1 },
  { id: "4:5", label: "Portrait 4:5", ratio: 4 / 5 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "3:2", label: "3:2", ratio: 3 / 2 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "9:16", label: "Story 9:16", ratio: 9 / 16 },
  { id: "passport", label: "Passport 35×45", ratio: 35 / 45 },
];

export const MIN_CROP_SIZE = 8;

function isHeicFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  return ext === "heic" || ext === "heif" || file.type === "image/heic" || file.type === "image/heif";
}

/** Decode any browser-supported image (plus HEIC/HEIF) into an HTMLImageElement. */
export async function loadImageFile(file: File): Promise<LoadedImage> {
  let source: Blob = file;

  if (isHeicFile(file)) {
    try {
      const heic2anyModule = await import("heic2any");
      const heic2any = heic2anyModule.default || heic2anyModule;
      const converted = await heic2any({ blob: file, toType: "image/png" });
      source = Array.isArray(converted) ? converted[0] : converted;
    } catch {
      throw new Error(`Could not decode HEIC photo "${file.name}".`);
    }
  }

  const objectUrl = URL.createObjectURL(source);
  const image = new Image();
  image.decoding = "async";

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`"${file.name}" is not a readable image.`));
      image.src = objectUrl;
    });
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }

  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) {
    URL.revokeObjectURL(objectUrl);
    throw new Error(`"${file.name}" has no measurable dimensions.`);
  }

  return { image, objectUrl, width, height };
}

export function releaseLoadedImage(loaded: LoadedImage | null): void {
  if (loaded) URL.revokeObjectURL(loaded.objectUrl);
}

/** Dimensions of the image after rotation (90/270 swap width and height). */
export function getTransformedSize(
  width: number,
  height: number,
  rotation: Rotation
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: height, height: width }
    : { width, height };
}

/**
 * Draw `image` rotated and flipped so that it exactly fills a `targetW × targetH`
 * area whose top-left corner is the current origin. Flips are applied in screen
 * space (before rotation), so "flip horizontal" always mirrors left/right as seen.
 */
export function drawTransformed(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  targetW: number,
  targetH: number,
  transform: TransformState
): void {
  const quarterTurn = transform.rotation === 90 || transform.rotation === 270;
  const drawW = quarterTurn ? targetH : targetW;
  const drawH = quarterTurn ? targetW : targetH;

  ctx.save();
  ctx.translate(targetW / 2, targetH / 2);
  ctx.scale(transform.flipH ? -1 : 1, transform.flipV ? -1 : 1);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

/** Largest rectangle of the given ratio, centred in the bounds (full bounds when free). */
export function getInitialCrop(boundsW: number, boundsH: number, ratio: number | null): CropRect {
  if (!ratio) return { x: 0, y: 0, w: boundsW, h: boundsH };
  let w = boundsW;
  let h = w / ratio;
  if (h > boundsH) {
    h = boundsH;
    w = h * ratio;
  }
  return { x: (boundsW - w) / 2, y: (boundsH - h) / 2, w, h };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Move a crop rectangle by (dx, dy), keeping it fully inside the bounds. */
export function moveCrop(
  start: CropRect,
  dx: number,
  dy: number,
  boundsW: number,
  boundsH: number
): CropRect {
  return {
    ...start,
    x: clamp(start.x + dx, 0, boundsW - start.w),
    y: clamp(start.y + dy, 0, boundsH - start.h),
  };
}

export type CropHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/**
 * Resize a crop rectangle by dragging one handle by (dx, dy). The opposite edge or
 * corner stays anchored; with a fixed ratio the rectangle keeps its proportions and
 * is limited to the space available on the anchored side.
 */
export function resizeCrop(
  start: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  boundsW: number,
  boundsH: number,
  ratio: number | null
): CropRect {
  const min = MIN_CROP_SIZE;
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;

  if (handle.includes("w")) left = clamp(left + dx, 0, right - min);
  if (handle.includes("e")) right = clamp(right + dx, left + min, boundsW);
  if (handle.includes("n")) top = clamp(top + dy, 0, bottom - min);
  if (handle.includes("s")) bottom = clamp(bottom + dy, top + min, boundsH);

  if (!ratio) {
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  // Fixed ratio: follow whichever dimension the drag grew the most, then fit the
  // result into the room available from the anchored corner.
  let w = right - left;
  let h = bottom - top;
  const horizontalOnly = handle === "e" || handle === "w";
  const verticalOnly = handle === "n" || handle === "s";
  if (horizontalOnly || (!verticalOnly && w / ratio >= h)) {
    h = w / ratio;
  } else {
    w = h * ratio;
  }

  const anchorRight = handle.includes("w");
  const anchorBottom = handle.includes("n");
  const fixedRight = start.x + start.w;
  const fixedBottom = start.y + start.h;
  // Edge handles re-centre on the other axis, so they may use its full extent
  const maxW = verticalOnly ? boundsW : anchorRight ? fixedRight : boundsW - start.x;
  const maxH = horizontalOnly ? boundsH : anchorBottom ? fixedBottom : boundsH - start.y;
  if (w > maxW) {
    w = maxW;
    h = w / ratio;
  }
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }

  // Edge handles keep the rectangle centred on the other axis.
  let x = anchorRight ? fixedRight - w : start.x;
  let y = anchorBottom ? fixedBottom - h : start.y;
  if (verticalOnly) x = clamp(start.x + (start.w - w) / 2, 0, boundsW - w);
  if (horizontalOnly) y = clamp(start.y + (start.h - h) / 2, 0, boundsH - h);

  return { x, y, w, h };
}

export function mimeForFormat(format: CropOutputFormat): string {
  if (format === "jpg") return "image/jpeg";
  if (format === "webp") return "image/webp";
  return "image/png";
}

/** Pick a sensible output format matching the source file when possible. */
export function defaultFormatFor(file: File): CropOutputFormat {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ext === "jpg" || ext === "jpeg" || ext === "heic" || ext === "heif") return "jpg";
  if (ext === "webp") return "webp";
  return "png";
}

/** Render the final cropped, rotated and flipped image at full resolution. */
export async function renderCroppedImage(
  loaded: LoadedImage,
  transform: TransformState,
  crop: CropRect,
  format: CropOutputFormat,
  quality = 0.92
): Promise<{ blob: Blob; width: number; height: number }> {
  const full = getTransformedSize(loaded.width, loaded.height, transform.rotation);
  const x = Math.round(clamp(crop.x, 0, full.width - 1));
  const y = Math.round(clamp(crop.y, 0, full.height - 1));
  const width = Math.max(1, Math.min(Math.round(crop.w), full.width - x));
  const height = Math.max(1, Math.min(Math.round(crop.h), full.height - y));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create an image canvas.");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (format === "jpg") {
    // JPEG has no transparency: paint white instead of letting it turn black
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
  }

  // Shift so the crop's top-left lands at (0, 0), then draw the whole transformed image
  ctx.translate(-x, -y);
  drawTransformed(ctx, loaded.image, full.width, full.height, transform);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mimeForFormat(format), format === "png" ? undefined : quality)
  );
  // Release the canvas backing store promptly (matters on memory-limited phones)
  canvas.width = 0;
  canvas.height = 0;

  if (!blob) {
    throw new Error(
      "The image is too large for this browser to export. Try a smaller crop or a desktop browser."
    );
  }
  return { blob, width, height };
}

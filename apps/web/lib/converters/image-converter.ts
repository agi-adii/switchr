export interface ImageConvertOptions {
  toFormat: string; // "webp" | "png" | "jpg" | "jpeg" | "bmp"
  quality?: number; // 0.1 to 1.0
  width?: number;
  height?: number;
  maintainAspectRatio?: boolean;
}

export interface ImageMetadata {
  width: number;
  height: number;
  format: string;
  size: number;
}

export async function getImageMetadata(file: File): Promise<ImageMetadata> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isHeic = ext === "heic" || ext === "heif" || file.type === "image/heic" || file.type === "image/heif";

  let sourceBlob: Blob = file;
  if (isHeic) {
    try {
      const heic2anyModule = await import("heic2any");
      const heic2any = heic2anyModule.default || heic2anyModule;
      const converted = await heic2any({
        blob: file,
        toType: "image/jpeg",
        quality: 0.1,
      });
      sourceBlob = Array.isArray(converted) ? converted[0] : converted;
    } catch {
      return {
        width: 0,
        height: 0,
        format: "HEIC",
        size: file.size,
      };
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(sourceBlob);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        format: file.name.split(".").pop()?.toUpperCase() || "IMAGE",
        size: file.size,
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to decode image metadata"));
    };

    img.src = url;
  });
}

/** Encode RGBA pixels as an uncompressed 24-bit bottom-up BMP (BITMAPINFOHEADER). */
function encodeBmp(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowSize = Math.ceil((width * 3) / 4) * 4; // rows are padded to 4-byte boundaries
  const pixelBytes = rowSize * height;
  const fileSize = 54 + pixelBytes;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER
  bytes[0] = 0x42; // 'B'
  bytes[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true); // pixel data offset
  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // positive = bottom-up rows
  view.setUint16(26, 1, true); // planes
  view.setUint16(28, 24, true); // bits per pixel
  view.setUint32(30, 0, true); // BI_RGB (uncompressed)
  view.setUint32(34, pixelBytes, true);
  view.setInt32(38, 2835, true); // 72 DPI
  view.setInt32(42, 2835, true);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    let dst = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const src = srcRow + x * 4;
      bytes[dst++] = data[src + 2]; // B
      bytes[dst++] = data[src + 1]; // G
      bytes[dst++] = data[src]; // R
    }
  }
  return new Blob([buffer], { type: "image/bmp" });
}

function parseSvgIntrinsicDimensions(svgText: string): { width: number; height: number } | null {
  const viewBoxMatch = svgText.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  const widthMatch = svgText.match(/\bwidth\s*=\s*["']([0-9.]+)(px|pt)?["']/i);
  const heightMatch = svgText.match(/\bheight\s*=\s*["']([0-9.]+)(px|pt)?["']/i);

  let w = widthMatch ? parseFloat(widthMatch[1]) * (widthMatch[2]?.toLowerCase() === "pt" ? 1.3333 : 1) : 0;
  let h = heightMatch ? parseFloat(heightMatch[1]) * (heightMatch[2]?.toLowerCase() === "pt" ? 1.3333 : 1) : 0;

  if (viewBoxMatch) {
    const parts = viewBoxMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      if (!w || !h) {
        w = parts[2];
        h = parts[3];
      }
    }
  }

  if (w > 0 && h > 0) {
    // Upscale tiny vector icon viewBoxes (e.g. 24x24) so rasterized PNG/JPG/WebP output is crisp
    const maxEdge = Math.max(w, h);
    if (maxEdge < 512) {
      const scale = 1024 / maxEdge;
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }
    return { width: Math.round(w), height: Math.round(h) };
  }
  return null;
}

export async function convertImage(
  file: File,
  options: ImageConvertOptions,
  onProgress?: (p: number) => void
): Promise<{ blob: Blob; url: string; newSize: number; width: number; height: number }> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isHeic = ext === "heic" || ext === "heif" || file.type === "image/heic" || file.type === "image/heif";
  const isSvg = ext === "svg" || file.type === "image/svg+xml";

  let svgDims: { width: number; height: number } | null = null;
  let sourceBlob: Blob = file;
  if (isSvg) {
    try {
      const svgText = await file.text();
      svgDims = parseSvgIntrinsicDimensions(svgText);
      // Inject explicit width & height on root <svg> if missing so all browsers decode exact aspect ratio
      if (svgDims && !/\bwidth\s*=/i.test(svgText.slice(0, 400))) {
        const patched = svgText.replace(
          /<svg\b/i,
          `<svg width="${svgDims.width}" height="${svgDims.height}"`
        );
        sourceBlob = new Blob([patched], { type: "image/svg+xml;charset=utf-8" });
      }
    } catch {
      // fall back to raw file
    }
  } else if (isHeic) {
    if (onProgress) onProgress(0.15);
    try {
      const heic2anyModule = await import("heic2any");
      const heic2any = heic2anyModule.default || heic2anyModule;
      const fmtLower = options.toFormat.toLowerCase();
      const isLosslessTarget =
        fmtLower === "png" ||
        fmtLower === "bmp" ||
        fmtLower === "ico" ||
        fmtLower === "gif" ||
        options.quality === undefined;
      const converted = await heic2any({
        blob: file,
        toType: isLosslessTarget ? "image/png" : "image/jpeg",
        quality: options.quality ?? 1.0,
      });
      sourceBlob = Array.isArray(converted) ? converted[0] : converted;
    } catch (heicErr) {
      console.error("HEIC decoding error:", heicErr);
      throw new Error(`Failed to decode HEIC file "${file.name}". Please ensure it is a valid HEIC/HEIF photo.`);
    }
  }

  return new Promise((resolve, reject) => {
    if (onProgress) onProgress(0.3);

    const img = new Image();
    const objectUrl = URL.createObjectURL(sourceBlob);

    img.onload = () => {
      try {
        if (onProgress) onProgress(0.5);

        const baseW = svgDims?.width || img.naturalWidth || 1024;
        const baseH = svgDims?.height || img.naturalHeight || 1024;

        let targetWidth = options.width || baseW;
        let targetHeight = options.height || baseH;

        if (options.maintainAspectRatio && (options.width || options.height)) {
          const ratio = baseW / baseH;
          if (options.width && !options.height) {
            targetHeight = Math.max(1, Math.round(options.width / ratio));
          } else if (options.height && !options.width) {
            targetWidth = Math.max(1, Math.round(options.height * ratio));
          } else if (options.width && options.height) {
            const fitScale = Math.min(options.width / baseW, options.height / baseH);
            targetWidth = Math.max(1, Math.round(baseW * fitScale));
            targetHeight = Math.max(1, Math.round(baseH * fitScale));
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Unable to create 2D canvas context");
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        // Fill white background for formats that don't support alpha channel (like JPG/BMP)
        const formatNormalized = options.toFormat.toLowerCase();
        if (formatNormalized === "jpg" || formatNormalized === "jpeg" || formatNormalized === "bmp") {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, targetWidth, targetHeight);
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        let mimeType = "image/png";
        if (formatNormalized === "jpg" || formatNormalized === "jpeg") {
          mimeType = "image/jpeg";
        } else if (formatNormalized === "webp") {
          mimeType = "image/webp";
        } else if (formatNormalized === "avif") {
          mimeType = "image/avif";
        } else if (formatNormalized === "bmp") {
          mimeType = "image/bmp";
        }

        const quality = options.quality ?? 1.0;

        if (onProgress) onProgress(0.8);

        if (formatNormalized === "ico") {
          Promise.all(
            [16, 32, 48, 256].map(
              (sz) =>
                new Promise<{ size: number; bytes: Uint8Array }>((resPng, rejPng) => {
                  const c = document.createElement("canvas");
                  c.width = sz;
                  c.height = sz;
                  const cctx = c.getContext("2d");
                  if (!cctx) {
                    rejPng(new Error("Canvas context unavailable for ICO generation"));
                    return;
                  }
                  cctx.imageSmoothingEnabled = true;
                  cctx.imageSmoothingQuality = "high";
                  // Center-contain non-square images inside square ICO frame without stretching
                  const fit = Math.min(sz / baseW, sz / baseH);
                  const dw = Math.max(1, Math.round(baseW * fit));
                  const dh = Math.max(1, Math.round(baseH * fit));
                  const dx = Math.round((sz - dw) / 2);
                  const dy = Math.round((sz - dh) / 2);
                  cctx.drawImage(img, dx, dy, dw, dh);
                  c.toBlob((b) => {
                    if (!b) {
                      rejPng(new Error("Failed to encode ICO frame"));
                      return;
                    }
                    b.arrayBuffer()
                      .then((ab) => resPng({ size: sz, bytes: new Uint8Array(ab) }))
                      .catch(rejPng);
                  }, "image/png");
                })
            )
          )
            .then((frames) => {
              const count = frames.length;
              const headerSize = 6 + count * 16;
              const totalSize =
                headerSize + frames.reduce((acc, f) => acc + f.bytes.byteLength, 0);
              const icoBytes = new Uint8Array(totalSize);
              const view = new DataView(icoBytes.buffer);
              view.setUint16(0, 0, true);     // reserved
              view.setUint16(2, 1, true);     // type = 1 (ICO)
              view.setUint16(4, count, true); // frame count

              let dataOffset = headerSize;
              frames.forEach((frame, idx) => {
                const entryPos = 6 + idx * 16;
                icoBytes[entryPos] = frame.size >= 256 ? 0 : frame.size;     // 0 means 256px per ICO spec
                icoBytes[entryPos + 1] = frame.size >= 256 ? 0 : frame.size;
                icoBytes[entryPos + 2] = 0;          // palette
                icoBytes[entryPos + 3] = 0;          // reserved
                view.setUint16(entryPos + 4, 1, true);  // color planes
                view.setUint16(entryPos + 6, 32, true); // bpp
                view.setUint32(entryPos + 8, frame.bytes.byteLength, true);
                view.setUint32(entryPos + 12, dataOffset, true);
                icoBytes.set(frame.bytes, dataOffset);
                dataOffset += frame.bytes.byteLength;
              });

              const icoBlob = new Blob([icoBytes], { type: "image/x-icon" });
              URL.revokeObjectURL(objectUrl);
              if (onProgress) onProgress(1.0);
              resolve({
                blob: icoBlob,
                url: URL.createObjectURL(icoBlob),
                newSize: icoBlob.size,
                width: 256,
                height: 256,
              });
            })
            .catch((icoErr) => {
              URL.revokeObjectURL(objectUrl);
              reject(icoErr);
            });
          return;
        }

        // Browsers cannot encode BMP via canvas.toBlob (they silently fall back to PNG),
        // so write a standard 24-bit BMP file from the pixel data ourselves.
        if (formatNormalized === "bmp") {
          const bmpBlob = encodeBmp(ctx.getImageData(0, 0, targetWidth, targetHeight));
          URL.revokeObjectURL(objectUrl);
          if (onProgress) onProgress(1.0);
          resolve({
            blob: bmpBlob,
            url: URL.createObjectURL(bmpBlob),
            newSize: bmpBlob.size,
            width: targetWidth,
            height: targetHeight,
          });
          return;
        }

        if (formatNormalized === "gif") {
          import("gifenc")
            .then(({ GIFEncoder, quantize, applyPalette }) => {
              const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
              const palette = quantize(imgData.data, 256);
              const index = applyPalette(imgData.data, palette);
              const gif = GIFEncoder();
              gif.writeFrame(index, targetWidth, targetHeight, { palette });
              gif.finish();
              const bytes = gif.bytes();
              const gifBlob = new Blob([bytes as any], { type: "image/gif" });
              URL.revokeObjectURL(objectUrl);
              if (onProgress) onProgress(1.0);
              resolve({
                blob: gifBlob,
                url: URL.createObjectURL(gifBlob),
                newSize: gifBlob.size,
                width: targetWidth,
                height: targetHeight,
              });
            })
            .catch((gifErr) => {
              URL.revokeObjectURL(objectUrl);
              reject(gifErr);
            });
          return;
        }

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error(`Failed to encode image to ${options.toFormat}`));
              return;
            }
            // toBlob silently falls back to PNG for formats the browser cannot encode
            // (e.g. AVIF in most browsers). Never hand out a mislabeled file.
            if (blob.type && blob.type !== mimeType) {
              reject(
                new Error(
                  `Your browser cannot create ${options.toFormat.toUpperCase()} images. Please choose another format.`
                )
              );
              return;
            }

            if (onProgress) onProgress(1.0);
            const outputUrl = URL.createObjectURL(blob);
            resolve({
              blob,
              url: outputUrl,
              newSize: blob.size,
              width: targetWidth,
              height: targetHeight,
            });
          },
          mimeType,
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load source image into canvas"));
    };

    img.src = objectUrl;
  });
}

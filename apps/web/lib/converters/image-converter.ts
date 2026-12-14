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

export async function convertImage(
  file: File,
  options: ImageConvertOptions,
  onProgress?: (p: number) => void
): Promise<{ blob: Blob; url: string; newSize: number; width: number; height: number }> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isHeic = ext === "heic" || ext === "heif" || file.type === "image/heic" || file.type === "image/heif";

  let sourceBlob: Blob = file;
  if (isHeic) {
    if (onProgress) onProgress(0.15);
    try {
      const heic2anyModule = await import("heic2any");
      const heic2any = heic2anyModule.default || heic2anyModule;
      const converted = await heic2any({
        blob: file,
        toType: options.toFormat.toLowerCase() === "png" ? "image/png" : "image/jpeg",
        quality: options.quality ?? 0.92,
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

        let targetWidth = options.width || img.naturalWidth;
        let targetHeight = options.height || img.naturalHeight;

        if (options.maintainAspectRatio && (options.width || options.height)) {
          const ratio = img.naturalWidth / img.naturalHeight;
          if (options.width && !options.height) {
            targetHeight = Math.round(options.width / ratio);
          } else if (options.height && !options.width) {
            targetWidth = Math.round(options.height * ratio);
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Unable to create 2D canvas context");
        }

        // Fill white background for formats that don't support alpha channel (like JPG)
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
        } else if (formatNormalized === "bmp") {
          mimeType = "image/bmp";
        }

        const quality = options.quality ?? 0.92;

        if (onProgress) onProgress(0.8);

        if (formatNormalized === "ico") {
          Promise.all(
            [16, 32, 48].map(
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
                  cctx.drawImage(img, 0, 0, sz, sz);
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
                icoBytes[entryPos] = frame.size;     // width
                icoBytes[entryPos + 1] = frame.size; // height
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
                width: 48,
                height: 48,
              });
            })
            .catch((icoErr) => {
              URL.revokeObjectURL(objectUrl);
              reject(icoErr);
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

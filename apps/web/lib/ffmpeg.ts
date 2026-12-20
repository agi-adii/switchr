import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

export interface ConvertMediaOptions {
  audioBitrate?: string;
  sampleRate?: string;
  preset?: "original" | "high" | "balanced" | "small" | "mobile";
}

let ffmpeg: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

export const resetFfmpeg = async (): Promise<void> => {
  if (ffmpeg) {
    try {
      ffmpeg.terminate();
    } catch {}
  }
  ffmpeg = null;
  loadPromise = null;
};

export const loadFfmpeg = async (): Promise<FFmpeg> => {
  if (ffmpeg && ffmpeg.loaded) return ffmpeg;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const instance = new FFmpeg();

    try {
      const test = await fetch("/ffmpeg/ffmpeg-core.js", { method: "HEAD" });
      if (test.ok) {
        await instance.load({
          coreURL: await toBlobURL("/ffmpeg/ffmpeg-core.js", "text/javascript"),
          wasmURL: await toBlobURL("/ffmpeg/ffmpeg-core.wasm", "application/wasm"),
        });
        ffmpeg = instance;
        return ffmpeg;
      }
    } catch (err) {
      console.warn("Local FFmpeg core not found, falling back to CDN:", err);
    }

    try {
      const cdnURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm";
      await instance.load({
        coreURL: await toBlobURL(`${cdnURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${cdnURL}/ffmpeg-core.wasm`, "application/wasm"),
      });
      ffmpeg = instance;
      return ffmpeg;
    } catch (err) {
      ffmpeg = null;
      loadPromise = null;
      throw err;
    }
  })();

  try {
    return await loadPromise;
  } finally {
    loadPromise = null;
  }
};

const AUDIO_ONLY_TARGETS = new Set(["mp3", "wav", "aac", "ogg", "flac", "m4a"]);

// libvorbis rejects fixed bitrates it cannot reach for the input layout (e.g. 320k on a
// mono 44.1 kHz track fails with "encoder setup failed"). Quality-based VBR works for
// any channel count, so map the requested bitrate to the closest -q:a level.
const vorbisQuality = (bitrate?: string): string => {
  const kbps = parseInt(bitrate || "320", 10) || 320;
  if (kbps >= 320) return "9";
  if (kbps >= 256) return "8";
  if (kbps >= 224) return "7";
  if (kbps >= 192) return "6";
  if (kbps >= 160) return "5";
  if (kbps >= 128) return "4";
  if (kbps >= 112) return "3";
  if (kbps >= 96) return "2";
  return "1";
};

export const convertFile = async (
  ffmpegInstance: FFmpeg,
  file: File,
  toFormat: string,
  onProgress: (progress: number) => void,
  options: ConvertMediaOptions = {}
): Promise<string> => {
  const { name } = file;
  const ext = name.split(".").pop()?.toLowerCase() || "bin";
  const fmt = toFormat.toLowerCase();

  const id = Math.random().toString(36).substring(2, 9);
  const inputName = `input_${id}.${ext}`;
  const outputName = `output_${id}.${fmt}`;

  const progressHandler = ({ progress }: { progress: number }) => {
    if (typeof progress === "number" && !isNaN(progress)) {
      onProgress(Math.min(0.98, Math.max(0.02, progress)));
    }
  };

  try {
    await ffmpegInstance.writeFile(inputName, await fetchFile(file));
    ffmpegInstance.on("progress", progressHandler);

    const args = ["-i", inputName];

    if (AUDIO_ONLY_TARGETS.has(fmt)) {
      args.push("-vn");

      if (fmt === "mp3") {
        args.push("-c:a", "libmp3lame", "-b:a", options.audioBitrate || "320k");
      } else if (fmt === "aac" || fmt === "m4a") {
        args.push("-c:a", "aac", "-b:a", options.audioBitrate || "320k");
      } else if (fmt === "ogg") {
        args.push("-c:a", "libvorbis", "-q:a", vorbisQuality(options.audioBitrate));
      } else if (fmt === "flac") {
        args.push("-c:a", "flac");
      } else if (fmt === "wav") {
        args.push("-c:a", "pcm_s16le");
      }

      if (options.sampleRate) {
        args.push("-ar", options.sampleRate);
      }
    } else if (fmt === "mp4" || fmt === "mov" || fmt === "mkv") {
      const preset = options.preset || "original";
      const crf =
        preset === "original"
          ? "16"
          : preset === "high"
          ? "19"
          : preset === "small"
          ? "28"
          : preset === "mobile"
          ? "26"
          : "23";

      const scaleFilter =
        preset === "mobile"
          ? "scale=min(720\\,iw):-2"
          : "scale=trunc(iw/2)*2:trunc(ih/2)*2";

      args.push(
        "-vf",
        scaleFilter,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        crf,
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        options.audioBitrate || "320k"
      );
    } else if (fmt === "webm") {
      args.push("-c:v", "libvpx", "-crf", "10", "-b:v", "8M", "-c:a", "libvorbis", "-q:a", vorbisQuality(options.audioBitrate));
    } else if (fmt === "gif") {
      args.push(
        "-vf",
        "fps=12,scale=min(480\\,iw):-2:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff:max_colors=256[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5",
        "-loop",
        "0",
        "-an",
        "-t",
        "15"
      );
    }

    args.push(outputName);

    const exitCode = await ffmpegInstance.exec(args);

    if (exitCode !== 0) {
      throw new Error(
        `FFmpeg exited with code ${exitCode}. Please verify the source media codec.`
      );
    }

    const data = await ffmpegInstance.readFile(outputName);
    const blob = new Blob([data as any], { type: getMimeType(fmt) });

    return URL.createObjectURL(blob);
  } finally {
    try {
      ffmpegInstance.off("progress", progressHandler);
    } catch {}
    try {
      await ffmpegInstance.deleteFile(inputName);
    } catch {}
    try {
      await ffmpegInstance.deleteFile(outputName);
    } catch {}
  }
};

const getMimeType = (ext: string): string => {
  const types: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    bmp: "image/bmp",
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
    mkv: "video/x-matroska",
    avi: "video/x-msvideo",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    aac: "audio/aac",
    m4a: "audio/mp4",
    ogg: "audio/ogg",
    flac: "audio/flac",
  };
  return types[ext] || "application/octet-stream";
};

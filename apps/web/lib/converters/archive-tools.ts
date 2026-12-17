import JSZip from "jszip";

export interface ZipEntry {
  name: string;
  size: number;
  date: Date;
  blob: Blob;
}

export async function createZip(
  files: { name: string; file: Blob | File }[],
  onProgress?: (percent: number) => void,
  options?: { compress?: boolean }
): Promise<Blob> {
  const zip = new JSZip();

  files.forEach(({ name, file }) => {
    zip.file(name, file);
  });

  const shouldCompress = options?.compress === true;

  return zip.generateAsync(
    {
      type: "blob",
      compression: shouldCompress ? "DEFLATE" : "STORE",
      ...(shouldCompress ? { compressionOptions: { level: 6 } } : {}),
    },
    (metadata) => {
      if (onProgress) onProgress(metadata.percent);
    }
  );
}

export async function extractZip(
  zipFile: File | Blob | ArrayBuffer | Uint8Array,
  onProgress?: (percent: number) => void
): Promise<ZipEntry[]> {
  const zip = new JSZip();
  const zipInput =
    typeof (zipFile as Blob).arrayBuffer === "function"
      ? await (zipFile as Blob).arrayBuffer()
      : zipFile;
  const loadedZip = await zip.loadAsync(zipInput);
  const entries: ZipEntry[] = [];
  const fileNames = Object.keys(loadedZip.files);

  let processed = 0;
  for (const filename of fileNames) {
    const item = loadedZip.files[filename];
    if (!item.dir) {
      const blob = await item.async("blob");
      entries.push({
        name: filename,
        size: blob.size,
        date: item.date,
        blob,
      });
    }
    processed++;
    if (onProgress) onProgress(Math.round((processed / fileNames.length) * 100));
  }

  return entries;
}

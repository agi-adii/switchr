/** Loads the PDF reader the first time it is needed. */
export async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
  }
  return pdfjs;
}

export interface PdfPeek {
  pageCount?: number;
  thumbnail?: string;
  locked?: boolean;
}

let queue: Promise<unknown> = Promise.resolve();

/** Page count and a small picture of page one. Files are read one at a time to keep memory low. */
export function peekPdf(file: File): Promise<PdfPeek> {
  const job = queue.then(() => readFirstPage(file));
  queue = job;
  return job;
}

async function readFirstPage(file: File): Promise<PdfPeek> {
  try {
    const pdfjs = await getPdfJs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    try {
      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale: 160 / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return { pageCount: doc.numPages };
      await page.render({ canvasContext: ctx, viewport }).promise;
      return { pageCount: doc.numPages, thumbnail: canvas.toDataURL("image/jpeg", 0.8) };
    } finally {
      void doc.destroy();
    }
  } catch (err) {
    // A missing thumbnail is fine. The tool itself reports real problems when it runs.
    return { locked: err instanceof Error && err.name === "PasswordException" };
  }
}

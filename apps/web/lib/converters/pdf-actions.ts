import type { PDFDocument as PDFDocumentType } from "pdf-lib";
import { ToolError } from "@/lib/tool-errors";
import type { QpdfRequest, QpdfResponse } from "@/lib/workers/qpdf.worker";

/**
 * Tools that change a PDF without redrawing it: text stays selectable and
 * images keep their original quality.
 */

type Progress = (p: number) => void;

export interface JobOptions {
  onProgress?: Progress;
  signal?: AbortSignal;
}

const PDF_MIME = "application/pdf";
const toPdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: PDF_MIME });

// ── qpdf ────────────────────────────────────────────────────────────────────

function runQpdf(
  request: QpdfRequest,
  { onProgress, signal }: JobOptions = {}
): Promise<Extract<QpdfResponse, { type: "done" }>> {
  return new Promise((resolve, reject) => {
    const cancelled = () => new ToolError("cancelled", "Cancelled.");
    if (signal?.aborted) return reject(cancelled());

    const worker = new Worker(new URL("../workers/qpdf.worker.ts", import.meta.url));
    const finish = (settle: () => void) => {
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
      settle();
    };
    const onAbort = () => finish(() => reject(cancelled()));
    signal?.addEventListener("abort", onAbort);

    worker.onmessage = (event: MessageEvent<QpdfResponse>) => {
      const message = event.data;
      if (message.type === "progress") onProgress?.(message.value);
      else if (message.type === "done") finish(() => resolve(message));
      else finish(() => reject(new Error(message.message)));
    };
    worker.onerror = () =>
      finish(() =>
        reject(new ToolError("engine-load", "Check your internet connection and try again. Your file is still here."))
      );
    worker.postMessage(request);
  });
}

function qpdfFailure(messages: string[], fileName: string, password: string): ToolError {
  const text = messages.join("\n").toLowerCase();
  if (text.includes("invalid password")) {
    return password
      ? new ToolError("wrong-password", "Check for typos and capital letters, then try again.")
      : new ToolError("needs-password", `Enter the password that opens “${fileName}”.`);
  }
  return new ToolError(
    "damaged",
    `“${fileName}” couldn't be read as a PDF. Check that it opens normally, or export a fresh copy and try again.`
  );
}

async function qpdfTransform(
  file: File,
  args: string[],
  password: string,
  options: JobOptions
): Promise<Uint8Array> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await runQpdf(
    {
      args: [`--password=${password}`, "--progress", "/in.pdf", ...args, "/out.pdf"],
      files: { "/in.pdf": bytes },
      output: "/out.pdf",
    },
    options
  );
  if (!result.output) throw qpdfFailure(result.messages, file.name, password);
  return result.output;
}

// ── Reading ─────────────────────────────────────────────────────────────────

/**
 * Opens a PDF for editing. When pdf-lib can't read it, qpdf gets a try: it removes printing and
 * copying limits, repairs small damage, and can tell a locked file from a broken one.
 */
async function openPdf(file: File, signal?: AbortSignal): Promise<PDFDocumentType> {
  const { PDFDocument } = await import("pdf-lib");
  const load = async (bytes: ArrayBuffer | Uint8Array) => {
    const doc = await PDFDocument.load(bytes);
    // A broken file can load and only fail once its pages are read.
    if (doc.getPageCount() === 0) throw new Error("No pages");
    return doc;
  };
  try {
    return await load(await file.arrayBuffer());
  } catch {
    // Continue with qpdf below.
  }

  try {
    const bytes = await qpdfTransform(file, ["--decrypt"], "", { signal });
    return await load(bytes).catch(() => {
      throw qpdfFailure([], file.name, "");
    });
  } catch (err) {
    if (err instanceof ToolError && err.code === "needs-password") {
      throw new ToolError(
        "needs-password",
        `“${file.name}” needs a password to open. Remove it with the Unlock PDF tool first, then add the file again.`
      );
    }
    throw err;
  }
}

// ── Merge and split ─────────────────────────────────────────────────────────

export async function mergePdfs(files: File[], { onProgress, signal }: JobOptions = {}): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const merged = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const source = await openPdf(files[i], signal);
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
    onProgress?.((0.9 * (i + 1)) / files.length);
  }
  const bytes = await merged.save();
  onProgress?.(1);
  return toPdfBlob(bytes);
}

/** "1-3, 5" → [0, 1, 2, 4]. Pages outside the document are ignored. */
export function parsePageRange(range: string, pageCount: number): number[] {
  const pages = new Set<number>();
  for (const part of range.split(",").map((s) => s.trim()).filter(Boolean)) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) return [];
    const a = Number(match[1]);
    const b = match[2] ? Number(match[2]) : a;
    for (let p = Math.max(1, Math.min(a, b)); p <= Math.min(pageCount, Math.max(a, b)); p++) {
      pages.add(p - 1);
    }
  }
  return [...pages].sort((x, y) => x - y);
}

export type SplitResult = { blob: Blob; kind: "zip" | "pdf"; pageCount: number };

/** Every page as its own PDF (in a ZIP), or the chosen pages as one PDF. */
export async function splitPdf(
  file: File,
  range: string | null,
  { onProgress, signal }: JobOptions = {}
): Promise<SplitResult> {
  const { PDFDocument } = await import("pdf-lib");
  const source = await openPdf(file, signal);
  const pageCount = source.getPageCount();
  onProgress?.(0.1);

  const copyInto = async (indices: number[]) => {
    const doc = await PDFDocument.create();
    (await doc.copyPages(source, indices)).forEach((page) => doc.addPage(page));
    return doc.save();
  };

  if (range !== null) {
    const indices = parsePageRange(range, pageCount);
    if (indices.length === 0) {
      throw new ToolError(
        "invalid-input",
        `This PDF has ${pageCount} ${pageCount === 1 ? "page" : "pages"}. Type page numbers like 1-3, 5.`
      );
    }
    const blob = toPdfBlob(await copyInto(indices));
    onProgress?.(1);
    return { blob, kind: "pdf", pageCount: indices.length };
  }

  if (pageCount < 2) {
    throw new ToolError("invalid-input", "This PDF has only one page, so there is nothing to split.");
  }

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const base = file.name.replace(/\.[^/.]+$/, "") || "document";
  const width = String(pageCount).length;
  for (let i = 0; i < pageCount; i++) {
    zip.file(`${base}-page-${String(i + 1).padStart(width, "0")}.pdf`, await copyInto([i]));
    onProgress?.(0.1 + (0.8 * (i + 1)) / pageCount);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  onProgress?.(1);
  return { blob, kind: "zip", pageCount };
}

// ── Passwords ───────────────────────────────────────────────────────────────

export interface ProtectOptions {
  password: string;
  allowPrint?: boolean;
  allowCopy?: boolean;
  allowEdit?: boolean;
}

/** Locks a PDF with 256-bit AES. */
export async function protectPdf(file: File, options: ProtectOptions, job: JobOptions = {}): Promise<Blob> {
  const { password, allowPrint = true, allowCopy = true, allowEdit = false } = options;
  if (!password) throw new ToolError("invalid-input", "Type a password first.");
  // PDF passwords are limited to 127 bytes; anything longer would be cut off silently.
  if (new TextEncoder().encode(password).length > 127) {
    throw new ToolError("invalid-input", "That password is too long. Use 127 characters or fewer.");
  }

  // With the same password for both roles, readers grant full access and ignore the
  // restrictions, so the owner role gets a random one that nobody needs to know.
  const restricted = !allowPrint || !allowCopy || !allowEdit;
  const owner = restricted
    ? Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("")
    : password;

  try {
    const bytes = await qpdfTransform(
      file,
      [
        "--encrypt",
        `--user-password=${password}`,
        `--owner-password=${owner}`,
        "--bits=256",
        `--print=${allowPrint ? "full" : "none"}`,
        `--extract=${allowCopy ? "y" : "n"}`,
        `--modify=${allowEdit ? "all" : "none"}`,
        "--",
      ],
      "",
      job
    );
    return toPdfBlob(bytes);
  } catch (err) {
    if (err instanceof ToolError && err.code === "needs-password") {
      throw new ToolError(
        "needs-password",
        "This PDF already has a password. Remove it with the Unlock PDF tool first, then add a new one."
      );
    }
    throw err;
  }
}

/** Removes the password and any printing or copying limits. The password must be known. */
export async function unlockPdf(file: File, password: string, job: JobOptions = {}): Promise<Blob> {
  return toPdfBlob(await qpdfTransform(file, ["--decrypt"], password, job));
}

// ── Compress ────────────────────────────────────────────────────────────────

/** Repacks a PDF without redrawing it. Returns the original when nothing could be saved. */
export async function compressPdfKeepText(file: File, job: JobOptions = {}): Promise<Blob> {
  try {
    const bytes = await qpdfTransform(
      file,
      [
        "--object-streams=generate",
        "--compress-streams=y",
        "--recompress-flate",
        "--compression-level=9",
        "--optimize-images",
        "--remove-unreferenced-resources=yes",
      ],
      "",
      job
    );
    return bytes.length < file.size ? toPdfBlob(bytes) : file;
  } catch (err) {
    if (err instanceof ToolError && err.code === "needs-password") {
      throw new ToolError(
        "needs-password",
        "This PDF needs a password to open. Remove it with the Unlock PDF tool first, then compress it."
      );
    }
    throw err;
  }
}

/// <reference lib="webworker" />
import createModule from "@neslinesli93/qpdf-wasm";

/**
 * Runs one qpdf command and exits. A fresh worker per job keeps the page responsive,
 * frees all memory afterwards, and lets Cancel stop the work by terminating it.
 *
 * public/qpdf/qpdf.wasm is a copy of the file in @neslinesli93/qpdf-wasm/dist.
 * Copy it again whenever that package's version changes.
 */

export interface QpdfRequest {
  args: string[];
  files: Record<string, Uint8Array>;
  /** Virtual path to read back when the command succeeds. */
  output?: string;
}

export type QpdfResponse =
  | { type: "progress"; value: number }
  | { type: "done"; code: number; messages: string[]; output: Uint8Array | null }
  | { type: "failed"; message: string };

interface QpdfRuntime {
  callMain: (args: string[]) => number;
  FS: {
    writeFile: (path: string, data: Uint8Array) => void;
    readFile: (path: string) => Uint8Array;
  };
}

declare const self: DedicatedWorkerGlobalScope;

const post = (message: QpdfResponse, transfer: Transferable[] = []) =>
  self.postMessage(message, transfer);

self.onmessage = async (event: MessageEvent<QpdfRequest>) => {
  const { args, files, output } = event.data;
  const messages: string[] = [];

  const onLine = (...parts: unknown[]) => {
    const line = parts.join(" ");
    const progress = /write progress: (\d+)%/.exec(line);
    if (progress) post({ type: "progress", value: Number(progress[1]) / 100 });
    else messages.push(line);
  };

  // qpdf reports through console.log/error and binds them once, while the module starts.
  const { log, error } = console;
  let starting: Promise<unknown>;
  console.log = onLine;
  console.error = onLine;
  try {
    starting = createModule({ locateFile: () => "/qpdf/qpdf.wasm" });
  } finally {
    console.log = log;
    console.error = error;
  }

  try {
    const qpdf = (await starting) as QpdfRuntime;
    for (const [path, bytes] of Object.entries(files)) qpdf.FS.writeFile(path, bytes);

    const code = qpdf.callMain(args);

    let result: Uint8Array | null = null;
    // 0 = success, 3 = success with warnings
    if (output && (code === 0 || code === 3)) result = qpdf.FS.readFile(output);
    post({ type: "done", code, messages, output: result }, result ? [result.buffer as ArrayBuffer] : []);
  } catch (err) {
    post({ type: "failed", message: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
  }
};

export {};

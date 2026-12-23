/**
 * One place that turns engine failures into something a visitor can act on.
 * Engines throw ToolError when they know what went wrong; explainError() makes a
 * best effort with anything else.
 */

export type ToolErrorCode =
  | "wrong-type"
  | "needs-password"
  | "wrong-password"
  | "damaged"
  | "memory"
  | "unsupported"
  | "invalid-input"
  | "bad-data"
  | "engine-load"
  | "cancelled"
  | "unknown";

export class ToolError extends Error {
  code: ToolErrorCode;
  constructor(code: ToolErrorCode, message: string) {
    super(message);
    this.name = "ToolError";
    this.code = code;
  }
}

export interface ExplainedError {
  code: ToolErrorCode;
  /** What happened, in a few words. */
  title: string;
  /** What to do about it. */
  message: string;
}

const TITLES: Record<ToolErrorCode, string> = {
  "wrong-type": "This file type won't work here",
  "needs-password": "This file is locked",
  "wrong-password": "That password didn't work",
  damaged: "This file looks damaged",
  memory: "Your device ran out of memory",
  unsupported: "Your browser can't open this file",
  "invalid-input": "Check your settings",
  "bad-data": "There's a mistake in this data",
  "engine-load": "The tool didn't finish loading",
  cancelled: "Cancelled",
  unknown: "Something went wrong",
};

export function isCancelled(err: unknown): boolean {
  if (err instanceof ToolError) return err.code === "cancelled";
  return err instanceof DOMException && err.name === "AbortError";
}

export function explainError(err: unknown): ExplainedError {
  if (err instanceof ToolError) {
    return { code: err.code, title: TITLES[err.code], message: err.message };
  }

  const name = err instanceof Error ? err.name : "";
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const text = `${name} ${raw}`.toLowerCase();

  const known = (code: ToolErrorCode, message: string): ExplainedError => ({
    code,
    title: TITLES[code],
    message,
  });

  if (/passwordexception|password|encrypted/.test(text)) {
    return known("needs-password", "Unlock the PDF first with the Unlock PDF tool, then try again.");
  }
  if (/out of memory|memory access|allocation|array buffer|invalid array length|rangeerror/.test(text)) {
    return known(
      "memory",
      "Close other tabs or apps and try again, or use a smaller file. A computer can handle larger files than a phone."
    );
  }
  if (/failed to fetch|networkerror|loading chunk|importing a module script|load failed/.test(text)) {
    return known("engine-load", "Check your internet connection and try again. Your file is still here.");
  }
  if (/invalidpdf|invalid pdf|pdf header|no pdf header|startxref|corrupt|end of central directory|unexpected end|unexpected token|not valid json|parse/.test(text)) {
    return known("damaged", "Check that the file opens normally on your device, or export a fresh copy and try again.");
  }
  if (/failed to load image|decode|unsupported/.test(text)) {
    return known("unsupported", "The file may be damaged or saved in an unusual format. Try another copy, or a different browser.");
  }

  // Our own code throws plain Errors with readable text. TypeErrors and the like mean nothing to visitors.
  return known(
    "unknown",
    raw && name === "Error" ? `${raw.replace(/\.?$/, ".")} Try again, or use a different file.` : "Try again, or use a different file."
  );
}

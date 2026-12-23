"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { extensionOf, kindOfFile } from "@/lib/file-types";

const TEXT = /^(txt|md|json|csv|tsv|sql|xml|html)$/;
const MAX_ROWS = 50;

type Table = { columns: string[]; rows: Record<string, unknown>[]; total: number };
type Preview = { type: "media"; url: string } | { type: "text"; text: string; cut: boolean } | ({ type: "table" } & Table);

function toTable(value: unknown): Table | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const rows = value.slice(0, MAX_ROWS);
  if (!rows.every((row) => row && typeof row === "object" && !Array.isArray(row))) return null;
  return { columns: [...new Set(rows.flatMap((row) => Object.keys(row)))], rows, total: value.length };
}

async function readText(blob: Blob, ext: string): Promise<Preview> {
  if (blob.size < 5 * 1024 * 1024 && (ext === "csv" || ext === "json")) {
    try {
      const text = await blob.text();
      const { csvToJson } = await import("@/lib/converters/data-converter");
      const table = toTable(ext === "csv" ? csvToJson(text) : JSON.parse(text));
      if (table) return { type: "table", ...table };
    } catch {
      // Not a simple list of records, so show it as text below.
    }
  }
  const limit = 20_000;
  return { type: "text", text: await blob.slice(0, limit).text(), cut: blob.size > limit };
}

const cell = (value: unknown) =>
  value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);

export function PreviewModal({ name, blob, onClose }: { name: string; blob: Blob; onClose: () => void }) {
  const [preview, setPreview] = useState<Preview>();
  const ext = extensionOf(name);
  const kind = kindOfFile(name);

  useEffect(() => {
    let url = "";
    let current = true;
    void (async () => {
      let next: Preview;
      if (TEXT.test(ext)) {
        next = await readText(blob, ext);
      } else {
        url = URL.createObjectURL(blob);
        next = { type: "media", url };
      }
      if (current) setPreview(next);
    })();
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [blob, ext]);

  return (
    <Modal title={name} onClose={onClose} className="max-w-4xl">
      <div className="flex min-h-60 items-center justify-center">
        {!preview && <p className="text-sm text-muted-foreground">Opening…</p>}

        {preview?.type === "media" &&
          (kind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.url} alt={name} className="max-h-[70dvh] max-w-full rounded-control object-contain" />
          ) : kind === "video" ? (
            <video controls playsInline src={preview.url} className="max-h-[70dvh] max-w-full rounded-control" />
          ) : kind === "audio" ? (
            <audio controls src={preview.url} className="w-full" />
          ) : (
            <iframe src={preview.url} title={name} className="h-[70dvh] w-full rounded-control border border-border" />
          ))}

        {preview?.type === "text" && (
          <div className="w-full self-start">
            <pre className="max-h-[70dvh] overflow-auto whitespace-pre-wrap break-words rounded-control bg-muted p-4 font-mono text-sm">
              {preview.text}
            </pre>
            {preview.cut && <p className="mt-2 text-sm text-muted-foreground">Only the start of the file is shown.</p>}
          </div>
        )}

        {preview?.type === "table" && (
          <div className="w-full self-start">
            <div className="max-h-[70dvh] overflow-auto rounded-control border border-border" tabIndex={0} role="region" aria-label="Table preview">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    {preview.columns.map((column) => (
                      <th key={column} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row, i) => (
                    <tr key={i} className="border-t border-border">
                      {preview.columns.map((column) => (
                        <td key={column} className="max-w-xs truncate px-3 py-2">
                          {cell(row[column])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.total > MAX_ROWS && (
              <p className="mt-2 text-sm text-muted-foreground">
                Showing the first {MAX_ROWS} of {preview.total} rows.
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

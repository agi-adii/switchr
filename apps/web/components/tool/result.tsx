"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, CircleAlert, CircleCheck, Download, Eye, RotateCcw, Smartphone } from "lucide-react";
import { TypeIcon } from "@/components/tool/file-list";
import { buttonClass } from "@/components/ui/button";
import type { ToolOutput } from "@/lib/convert";
import { extensionOf, formatSize, suggestTools } from "@/lib/file-types";
import { setIncomingFiles } from "@/lib/incoming-files";
import type { ExplainedError } from "@/lib/tool-errors";
import { MAX_TRANSFER_BYTES } from "@/lib/transfer-constants";
import { downloadBlob } from "@/lib/utils";

const PreviewModal = dynamic(() => import("@/components/preview-modal").then((m) => m.PreviewModal), { ssr: false });
const QrModal = dynamic(() => import("@/components/qr-modal").then((m) => m.QrModal), { ssr: false });

export interface JobResult {
  output: ToolOutput;
  originalSize: number;
}

export interface JobFailure {
  fileName: string;
  error: ExplainedError;
}

type Dialog = { type: "preview" | "phone"; name: string; blob: Blob };

const CAN_PREVIEW = /^(jpe?g|png|webp|gif|bmp|svg|mp3|wav|ogg|aac|flac|m4a|mp4|webm|pdf|txt|json|csv|tsv|sql|xml|html|md)$/;
const canPreview = (name: string) => CAN_PREVIEW.test(extensionOf(name));

function SizeChange({ before, after }: { before: number; after: number }) {
  const saved = Math.round((1 - after / before) * 100);
  return (
    <span className="tabular-nums">
      {formatSize(before)} <span aria-label="became">→</span> {formatSize(after)}
      {saved >= 1 && <strong className="font-semibold text-success"> · {saved}% smaller</strong>}
    </span>
  );
}

function FileRow({
  name,
  blob,
  before,
  onPreview,
}: {
  name: string;
  blob: Blob;
  before?: number;
  onPreview: () => void;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <TypeIcon name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={name}>
          {name}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {before === undefined ? formatSize(blob.size) : <SizeChange before={before} after={blob.size} />}
        </p>
      </div>
      {canPreview(name) && (
        <button
          type="button"
          onClick={onPreview}
          aria-label={`Preview ${name}`}
          className={buttonClass({ variant: "quiet", size: "icon" })}
        >
          <Eye className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={() => downloadBlob(blob, name.split("/").pop() ?? name)}
        aria-label={`Download ${name}`}
        className={buttonClass({ size: "icon", className: "sm:w-auto sm:px-4" })}
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">Download</span>
      </button>
    </li>
  );
}

export function ResultPanel({
  results,
  failures,
  shrinks,
  currentHref,
  againLabel,
  extra,
  onAgain,
  onAdjust,
}: {
  results: JobResult[];
  failures: JobFailure[];
  /** The tool's whole point is a smaller file, so say so when there was nothing to save. */
  shrinks: boolean;
  currentHref: string;
  againLabel: string;
  extra?: ReactNode;
  onAgain: () => void;
  onAdjust?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [dialog, setDialog] = useState<Dialog>();
  const [zipping, setZipping] = useState(false);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "center" });
  }, []);

  const single = results.length === 1 ? results[0] : undefined;
  const main = single && !single.output.filesOnly ? single.output : undefined;
  const parts = single?.output.files ?? [];
  const nothingSaved = shrinks && single && single.output.blob.size > single.originalSize * 0.99;

  const downloadEverything = async () => {
    if (main) return downloadBlob(main.blob, main.name);
    const files = single ? parts : results.map(({ output }) => output);
    if (files.length === 1) return downloadBlob(files[0].blob, files[0].name.split("/").pop() ?? files[0].name);
    if (single) {
      // Files from a ZIP: packing them again would be pointless, so save them one after another.
      for (const file of files) {
        downloadBlob(file.blob, file.name.split("/").pop() ?? file.name);
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      return;
    }
    setZipping(true);
    try {
      const { createZip } = await import("@/lib/converters/archive-tools");
      const taken = new Set<string>();
      const entries = files.map(({ name, blob }) => {
        let unique = name;
        for (let n = 2; taken.has(unique); n++) unique = name.replace(/(\.[^.]+)?$/, ` (${n})$1`);
        taken.add(unique);
        return { name: unique, file: blob };
      });
      downloadBlob(await createZip(entries), "switchr-files.zip");
    } finally {
      setZipping(false);
    }
  };

  const fileCount = single ? Math.max(1, parts.length) : results.length;
  const title = nothingSaved
    ? "There was almost nothing to save"
    : fileCount > 1
      ? `Your ${fileCount} files are ready`
      : "Your file is ready";

  const passOn = results.length === 1 ? (main ?? undefined) : undefined;
  const nextTools = suggestTools(results.map(({ output }) => output.name))
    .filter((tool) => tool.href !== currentHref && tool.id !== "create-zip")
    .slice(0, 3);

  const downloadLabel = main ? "Download" : fileCount === 1 ? "Download" : single ? "Download all" : "Download all (ZIP)";

  return (
    <div className="p-5 sm:p-8">
      <div className="text-center">
        <CircleCheck className="mx-auto h-10 w-10 text-success" strokeWidth={1.5} aria-hidden />
        <h2 ref={heading} tabIndex={-1} className="type-h2 mt-3 outline-none">
          {title}
        </h2>
        {main && (
          <>
            <p className="mt-2 break-all text-sm font-medium">{main.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {nothingSaved ? (
                <>
                  {formatSize(main.blob.size)}. This file was already compact.
                  {onAdjust && " Different settings may make it smaller."}
                </>
              ) : (
                <SizeChange before={single!.originalSize} after={main.blob.size} />
              )}
            </p>
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            disabled={zipping}
            onClick={() => void downloadEverything()}
            className={buttonClass({ variant: "primary", size: "lg", className: "sm:min-w-52" })}
          >
            <Download className="h-5 w-5" />
            {zipping ? "Packing…" : downloadLabel}
          </button>
          {main && canPreview(main.name) && (
            <button
              type="button"
              onClick={() => setDialog({ type: "preview", name: main.name, blob: main.blob })}
              className={buttonClass({ size: "lg" })}
            >
              <Eye className="h-5 w-5" /> Preview
            </button>
          )}
          {main && main.blob.size <= MAX_TRANSFER_BYTES && (
            <button
              type="button"
              onClick={() => setDialog({ type: "phone", name: main.name, blob: main.blob })}
              className={buttonClass({ size: "lg", className: "max-md:hidden" })}
            >
              <Smartphone className="h-5 w-5" /> Send to phone
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-x-2">
          <button type="button" onClick={onAgain} className={buttonClass({ variant: "quiet" })}>
            <RotateCcw className="h-4 w-4" /> {againLabel}
          </button>
          {onAdjust && (
            <button type="button" onClick={onAdjust} className={buttonClass({ variant: "quiet" })}>
              Change settings
            </button>
          )}
        </div>
      </div>

      {extra && <div className="mt-6">{extra}</div>}

      {(results.length > 1 || parts.length > 0) && (
        <ul className="mt-6 max-h-96 divide-y divide-border overflow-y-auto rounded-card border border-border">
          {results.length > 1
            ? results.map(({ output, originalSize }, i) => (
                <FileRow
                  key={i}
                  name={output.name}
                  blob={output.blob}
                  before={originalSize}
                  onPreview={() => setDialog({ type: "preview", name: output.name, blob: output.blob })}
                />
              ))
            : parts.map((part, i) => (
                <FileRow
                  key={i}
                  name={part.name}
                  blob={part.blob}
                  onPreview={() => setDialog({ type: "preview", ...part })}
                />
              ))}
        </ul>
      )}

      {failures.length > 0 && (
        <div role="alert" className="mt-6 rounded-card bg-destructive-surface p-4 text-sm">
          <p className="flex items-center gap-2 font-medium text-destructive">
            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />
            {failures.length === 1 ? "1 file didn't work" : `${failures.length} files didn't work`}
          </p>
          <ul className="mt-2 space-y-1.5">
            {failures.map(({ fileName, error }, i) => (
              <li key={i}>
                <span className="font-medium break-all">{fileName}</span>: {error.title}. {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {nextTools.length > 0 && (
        <div className="mt-8 border-t border-border pt-6">
          <h3 className="type-h3">Do more with this {fileCount > 1 ? "result" : "file"}</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {nextTools.map((tool) => (
              <li key={tool.id}>
                <Link
                  href={tool.href}
                  onClick={() => {
                    if (passOn) setIncomingFiles([new File([passOn.blob], passOn.name, { type: passOn.blob.type })]);
                  }}
                  className="group flex min-h-11 items-center justify-between gap-2 rounded-control border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-input hover:bg-muted"
                >
                  {tool.title}
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dialog?.type === "preview" && (
        <PreviewModal name={dialog.name} blob={dialog.blob} onClose={() => setDialog(undefined)} />
      )}
      {dialog?.type === "phone" && (
        <QrModal fileName={dialog.name} blob={dialog.blob} onClose={() => setDialog(undefined)} />
      )}
    </div>
  );
}

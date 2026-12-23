"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleAlert, FilePlus2, Plus, TriangleAlert } from "lucide-react";
import { FileList, type WorkFile } from "@/components/tool/file-list";
import { ResultPanel, type JobFailure, type JobResult } from "@/components/tool/result";
import { TextAreaField, TextField } from "@/components/tool/fields";
import { buttonClass } from "@/components/ui/button";
import type { ToolOutput } from "@/lib/convert";
import type { JobOptions } from "@/lib/converters/pdf-actions";
import { extensionOf, formatSize, kindOfFile, matchesAccept, suggestTools } from "@/lib/file-types";
import { saveHistoryItem } from "@/lib/history-store";
import { setIncomingFiles, takeIncomingFiles } from "@/lib/incoming-files";
import { ToolError, explainError, isCancelled, type ExplainedError } from "@/lib/tool-errors";
import type { CatalogTool } from "@/lib/tools-catalog";
import { useFileDrop } from "@/lib/use-file-drop";
import { cn } from "@/lib/utils";

/**
 * The work area shared by every tool. It moves through five states:
 * empty → files added (with options) → working → done, or back to the files with an error.
 */

export interface PasteOption {
  label: string;
  placeholder: string;
  action: string;
  mono?: boolean;
  /** Adds an optional title box with this label. */
  titleLabel?: string;
  toFile: (text: string, title: string) => File;
  /** Start straight away instead of showing the options first. */
  runNow?: boolean;
}

export interface WorkspaceProps {
  /** Page address, so "what next" never suggests the tool you are already using. */
  href: string;
  accept: string;
  /** Plain name for what goes in: "PDFs", "iPhone photos". */
  noun: string;
  /** one: a single file. combine: all files make one result. batch: one result per file. */
  mode: "one" | "combine" | "batch";
  sortable?: boolean;
  minFiles?: number;
  shrinks?: boolean;
  actionLabel: string;
  busyLabel: string;
  againLabel?: string;
  options?: (files: File[]) => ReactNode;
  paste?: PasteOption;
  run: (files: File[], job: JobOptions) => Promise<ToolOutput>;
  /** Something extra to show with a single finished file, such as before and after. */
  resultView?: (output: ToolOutput) => ReactNode;
}

type State =
  | { phase: "edit"; error?: ExplainedError }
  | { phase: "working"; progress: number; current: number; total: number }
  | { phase: "done"; results: JobResult[]; failures: JobFailure[] };

interface Rejection {
  message: string;
  tools: CatalogTool[];
  files: File[];
}

const MB = 1024 * 1024;

function largeJobNotice(files: File[], mode: WorkspaceProps["mode"]): string | null {
  const phone = window.matchMedia("(pointer: coarse)").matches;
  const limitFor = (file: File) => {
    const kind = kindOfFile(file.name);
    const limit = kind === "video" ? 200 : kind === "image" ? 50 : 100;
    return (phone ? limit / 2 : limit) * MB;
  };
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const isLarge =
    files.some((file) => file.size > limitFor(file)) ||
    (mode === "combine" && files.length > 0 && total > limitFor(files[0]) * 2);
  if (!isLarge) return null;
  return `This is a large job (${formatSize(total)}). It can take several minutes and may run out of memory${
    phone ? ", so a computer is a safer choice" : ""
  }. Keep this tab open, and close other tabs first.`;
}

const describeTypes = (accept: string) => {
  const names = accept
    .split(",")
    .map((rule) => rule.trim())
    .filter((rule) => rule.startsWith("."))
    .map((rule) => rule.slice(1).toUpperCase());
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0];
};

export function ToolWorkspace({
  href,
  accept,
  noun,
  mode,
  sortable = false,
  minFiles = 1,
  shrinks = false,
  actionLabel,
  busyLabel,
  againLabel = "Convert another",
  options,
  paste,
  run,
  resultView,
}: WorkspaceProps) {
  const [files, setFiles] = useState<WorkFile[]>([]);
  const [state, setState] = useState<State>({ phase: "edit" });
  const [rejection, setRejection] = useState<Rejection>();
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController>(undefined);
  const working = state.phase === "working";

  // ── Files ──
  const addFiles = useCallback(
    (incoming: File[]) => {
      if (incoming.length === 0) return;
      const good = incoming.filter((file) => matchesAccept(file, accept));
      const bad = incoming.filter((file) => !matchesAccept(file, accept));
      if (bad.length > 0) {
        const types = describeTypes(accept);
        setRejection({
          message: `${bad.length === 1 ? `“${bad[0].name}” isn't a file this tool can use.` : `${bad.length} files aren't a type this tool can use.`}${types ? ` It works with ${types} files.` : ""}`,
          tools: suggestTools(bad.map((file) => file.name))
            .filter((tool) => tool.id !== "create-zip")
            .slice(0, 3),
          files: bad,
        });
      } else {
        setRejection(undefined);
      }
      if (good.length === 0) return;

      const added = good.map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }));
      setState({ phase: "edit" });
      setFiles((previous) => (mode === "one" ? added.slice(0, 1) : [...previous, ...added]));
    },
    [accept, mode]
  );

  // Object URLs keep a file in memory until they are released.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const current = new Set(files.map((item) => item.url));
    for (const url of urls.current) if (!current.has(url)) URL.revokeObjectURL(url);
    urls.current = current;
  }, [files]);
  useEffect(
    () => () => {
      abort.current?.abort();
      for (const url of urls.current) URL.revokeObjectURL(url);
    },
    []
  );

  // Files handed over from the homepage or from another tool's result.
  useEffect(() => {
    addFiles(takeIncomingFiles());
  }, [addFiles]);

  const dragging = useFileDrop(addFiles, !working);

  const reset = () => {
    setFiles([]);
    setRejection(undefined);
    setState({ phase: "edit" });
  };

  // ── Work ──
  const start = async (chosen: File[]) => {
    const jobs = mode === "batch" ? chosen.map((file) => [file]) : [chosen];
    const controller = new AbortController();
    abort.current = controller;
    const { signal } = controller;
    const stopped = new Promise<never>((_, reject) => {
      signal.addEventListener("abort", () => reject(new ToolError("cancelled", "Cancelled.")));
    });
    stopped.catch(() => {});

    const results: JobResult[] = [];
    const failures: JobFailure[] = [];
    setState({ phase: "working", progress: 0, current: 1, total: jobs.length });

    for (const [index, job] of jobs.entries()) {
      const onProgress = (value: number) => {
        if (signal.aborted) return;
        const progress = (index + Math.min(1, Math.max(0, value))) / jobs.length;
        setState((s) =>
          s.phase === "working" ? { ...s, progress: Math.max(s.progress, progress), current: index + 1 } : s
        );
      };
      try {
        onProgress(0);
        // Some engines can't stop halfway. The race returns at once and their late result is dropped.
        const output = await Promise.race([run(job, { onProgress, signal }), stopped]);
        const originalSize = job.reduce((sum, file) => sum + file.size, 0);
        results.push({ output, originalSize });
        if (!output.filesOnly) {
          saveHistoryItem(
            {
              fileName: output.name,
              fromFormat: extensionOf(job[0].name),
              toFormat: extensionOf(output.name),
              originalSize,
              convertedSize: output.blob.size,
            },
            output.blob
          );
        }
      } catch (err) {
        if (signal.aborted || isCancelled(err)) {
          setState({ phase: "edit" });
          return;
        }
        console.error(err);
        failures.push({ fileName: job[0].name, error: explainError(err) });
      }
    }

    if (results.length === 0) setState({ phase: "edit", error: failures[0].error });
    else setState({ phase: "done", results, failures });
  };

  // ── View ──
  const picker = (
    <input
      ref={input}
      type="file"
      accept={accept === "*/*" ? undefined : accept}
      multiple={mode !== "one"}
      hidden
      onChange={(e) => {
        addFiles(Array.from(e.target.files ?? []));
        e.target.value = "";
      }}
    />
  );
  const choose = () => input.current?.click();

  const rejected = rejection && (
    <div role="alert" className="rounded-card bg-destructive-surface p-4 text-sm">
      <p className="flex gap-2">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
        <span className="min-w-0 break-words">{rejection.message}</span>
      </p>
      {rejection.tools.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-x-1 pl-6">
          Try
          {rejection.tools.map((tool) => (
            <Link
              key={tool.id}
              href={tool.href}
              onClick={() => setIncomingFiles(rejection.files)}
              className="inline-flex min-h-11 items-center px-1.5 font-medium text-ink underline underline-offset-4"
            >
              {tool.title}
            </Link>
          ))}
        </p>
      )}
    </div>
  );

  if (state.phase === "done") {
    return (
      <section aria-label="Result" className="surface">
        <ResultPanel
          results={state.results}
          failures={state.failures}
          shrinks={shrinks}
          currentHref={href}
          againLabel={againLabel}
          extra={state.results.length === 1 && resultView?.(state.results[0].output)}
          onAgain={reset}
          onAdjust={options ? () => setState({ phase: "edit" }) : undefined}
        />
      </section>
    );
  }

  if (state.phase === "working") {
    const percent = Math.round(state.progress * 100);
    return (
      <section aria-label="Progress" className="surface flex min-h-72 flex-col items-center justify-center p-6 text-center">
        <h2 className="type-h2">{busyLabel}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {state.total > 1 ? `File ${state.current} of ${state.total}` : percent === 0 ? "Getting ready" : `${percent}% done`}
        </p>
        <div
          role="progressbar"
          aria-label={busyLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent === 0 ? undefined : percent}
          className="mt-5 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-muted ring-1 ring-border"
        >
          <div
            className={cn("h-full origin-left rounded-full bg-primary transition-[width]", percent === 0 && "animate-pulse")}
            style={{ width: `${Math.max(4, percent)}%` }}
          />
        </div>
        <button type="button" onClick={() => abort.current?.abort()} className={buttonClass({ className: "mt-6 min-w-32" })}>
          Cancel
        </button>
      </section>
    );
  }

  if (files.length === 0) {
    return (
      <section aria-label="Add files" className="surface p-3 sm:p-4">
        {picker}
        <div
          onClick={choose}
          className={cn(
            "flex min-h-60 cursor-pointer flex-col items-center justify-center rounded-control border-2 border-dashed border-input px-4 py-8 text-center transition-colors sm:min-h-72",
            dragging ? "border-ink bg-ink/8" : "hover:border-ink hover:bg-muted"
          )}
        >
          <FilePlus2 className="h-10 w-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="type-h2 mt-3 pointer-coarse:hidden">
            {dragging ? "Let go to add them" : `Drop your ${noun} here`}
          </p>
          <p className="type-h2 mt-3 hidden pointer-coarse:block">Add your {noun}</p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              choose();
            }}
            className={buttonClass({ variant: "primary", size: "lg", className: "mt-5 min-w-52" })}
          >
            {mode === "one" ? "Choose a file" : "Choose files"}
          </button>
        </div>
        {rejected && <div className="mt-3">{rejected}</div>}
        {paste && (
          <PasteBox
            paste={paste}
            onFile={(file) => {
              addFiles([file]);
              if (paste.runNow) void start([file]);
            }}
          />
        )}
      </section>
    );
  }

  const plain = files.map((item) => item.file);
  const missing = minFiles - files.length;
  const notice = largeJobNotice(plain, mode);
  const optionFields = options?.(plain);

  return (
    <section aria-label="Your files" className={cn("surface transition-shadow", dragging && "ring-2 ring-ink")}>
      {picker}
      <div className="space-y-6 p-4 sm:p-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-h3">
              {files.length === 1 ? "1 file" : `${files.length} files`}
              {sortable && files.length > 1 && (
                <span className="font-normal text-muted-foreground max-sm:hidden"> · drag to change the order</span>
              )}
            </h2>
            <button type="button" onClick={choose} className={buttonClass()}>
              {mode !== "one" && <Plus className="h-4 w-4" />}
              {mode === "one" ? "Change file" : "Add more"}
            </button>
          </div>
          <FileList
            files={files}
            sortable={sortable}
            onChange={setFiles}
            onRemove={(id) => {
              setState({ phase: "edit" });
              setFiles((previous) => previous.filter((item) => item.id !== id));
            }}
          />
          {rejected}
        </div>

        {optionFields && <div className="space-y-5">{optionFields}</div>}

        {notice && (
          <p className="flex gap-2 rounded-card bg-warning-surface p-4 text-sm">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            {notice}
          </p>
        )}
        {state.error && (
          <div role="alert" className="flex gap-2 rounded-card bg-destructive-surface p-4 text-sm">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
            <p className="min-w-0 break-words">
              <strong className="font-semibold text-destructive">{state.error.title}.</strong> {state.error.message}
            </p>
          </div>
        )}
      </div>

      <div className="sticky bottom-[var(--tabbar)] z-20 rounded-b-card border-t border-border bg-card p-3 sm:px-6 sm:py-4 md:static">
        <button
          type="button"
          disabled={missing > 0}
          onClick={() => void start(plain)}
          className={buttonClass({ variant: "primary", size: "lg", className: "w-full sm:w-auto sm:min-w-56" })}
        >
          {actionLabel}
        </button>
        {missing > 0 && (
          <p className="mt-2 text-sm text-muted-foreground sm:ml-3 sm:mt-0 sm:inline">
            Add {missing === 1 ? "one more file" : `${missing} more files`} to continue.
          </p>
        )}
      </div>
    </section>
  );
}

function PasteBox({ paste, onFile }: { paste: PasteOption; onFile: (file: File) => void }) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  return (
    <div className="space-y-4 px-1 pb-1 pt-5 sm:px-2">
      <TextAreaField
        label={paste.label}
        placeholder={paste.placeholder}
        mono={paste.mono}
        value={text}
        onChange={setText}
      />
      {text.trim() && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {paste.titleLabel && (
            <TextField label={paste.titleLabel} value={title} onChange={setTitle} className="sm:w-72" />
          )}
          <button
            type="button"
            onClick={() => onFile(paste.toFile(text, title.trim()))}
            className={buttonClass({ variant: "primary" })}
          >
            {paste.action}
          </button>
        </div>
      )}
    </div>
  );
}

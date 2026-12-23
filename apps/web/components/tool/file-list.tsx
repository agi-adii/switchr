"use client";

import { useEffect, useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Code2,
  File as FileGlyph,
  FileText,
  GripVertical,
  Image as ImageGlyph,
  Lock,
  Music,
  Video,
  X,
} from "lucide-react";
import { FileIcon, type FileKind } from "@/components/file-icon";
import { buttonClass } from "@/components/ui/button";
import { extensionOf, formatSize, kindOfFile } from "@/lib/file-types";
import { peekPdf, type PdfPeek } from "@/lib/pdfjs";

export interface WorkFile {
  id: string;
  file: File;
  /** Object URL, created and released by the workspace. */
  url: string;
}

const GLYPHS: Record<FileKind, typeof FileGlyph> = {
  pdf: FileText,
  image: ImageGlyph,
  video: Video,
  audio: Music,
  document: FileText,
  data: Code2,
};

/** Reading very large PDFs just for a thumbnail would slow down the real job. */
const MAX_PDF_PEEK = 50 * 1024 * 1024;

export function TypeIcon({ name }: { name: string }) {
  const kind = kindOfFile(name);
  const glyph = extensionOf(name) === "zip" ? Archive : kind ? GLYPHS[kind] : FileGlyph;
  return <FileIcon icon={glyph} kind={kind ?? "data"} />;
}

function Thumb({ item, peek }: { item: WorkFile; peek?: PdfPeek }) {
  const [failed, setFailed] = useState(false);
  const { name } = item.file;
  const kind = kindOfFile(name);
  const frame = "h-14 w-14 shrink-0 rounded-control border border-border bg-muted object-cover";

  if (!failed && kind === "image" && !/^hei[cf]$/.test(extensionOf(name))) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.url} alt="" className={frame} onError={() => setFailed(true)} />;
  }
  if (!failed && kind === "video") {
    return (
      <video
        src={`${item.url}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        tabIndex={-1}
        aria-hidden
        className={frame}
        onError={() => setFailed(true)}
      />
    );
  }
  if (peek?.thumbnail) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={peek.thumbnail} alt="" className={`${frame} object-top`} />;
  }
  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center">
      <TypeIcon name={name} />
    </span>
  );
}

function Row({
  item,
  index,
  count,
  sortable,
  onMove,
  onRemove,
}: {
  item: WorkFile;
  index: number;
  count: number;
  sortable: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (id: string) => void;
}) {
  const controls = useDragControls();
  const [peek, setPeek] = useState<PdfPeek>();
  const { file } = item;

  useEffect(() => {
    if (extensionOf(file.name) !== "pdf" || file.size > MAX_PDF_PEEK) return;
    let current = true;
    void peekPdf(file).then((result) => {
      if (current) setPeek(result);
    });
    return () => {
      current = false;
    };
  }, [file]);

  const details = [
    formatSize(file.size),
    peek?.pageCount && `${peek.pageCount} ${peek.pageCount === 1 ? "page" : "pages"}`,
  ].filter(Boolean);

  const body = (
    <>
      {sortable && (
        <span
          onPointerDown={(e) => controls.start(e)}
          className="-ml-2 hidden h-11 w-8 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing min-[400px]:flex"
          aria-hidden
        >
          <GripVertical className="h-5 w-5" />
        </span>
      )}
      <Thumb item={item} peek={peek} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-all text-sm font-medium" title={file.name}>
          {file.name}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm tabular-nums text-muted-foreground">
          {details.join(" · ")}
          {peek?.locked && (
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3.5 w-3.5" aria-hidden /> Locked
            </span>
          )}
        </p>
      </div>
      {sortable && (
        <span className="flex max-sm:order-last max-sm:-mb-1 max-sm:-mr-2 max-sm:-mt-2 max-sm:basis-full max-sm:justify-end">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
            aria-label={`Move ${file.name} up`}
            className={buttonClass({ variant: "quiet", size: "icon" })}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
            aria-label={`Move ${file.name} down`}
            className={buttonClass({ variant: "quiet", size: "icon" })}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        </span>
      )}
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        aria-label={`Remove ${file.name}`}
        className={buttonClass({ variant: "quiet", size: "icon", className: "-mr-2" })}
      >
        <X className="h-4 w-4" />
      </button>
    </>
  );

  // On phones the arrows get a line of their own, which leaves room for the file name.
  const rowClass = `flex items-center gap-3 bg-card px-4 py-2.5 ${sortable ? "max-sm:flex-wrap" : ""}`;
  if (!sortable) return <li className={rowClass}>{body}</li>;
  return (
    <Reorder.Item value={item} dragListener={false} dragControls={controls} className={`relative ${rowClass}`}>
      {body}
    </Reorder.Item>
  );
}

export function FileList({
  files,
  sortable,
  onChange,
  onRemove,
}: {
  files: WorkFile[];
  sortable: boolean;
  onChange: (files: WorkFile[]) => void;
  onRemove: (id: string) => void;
}) {
  const canSort = sortable && files.length > 1;
  const move = (from: number, to: number) => {
    const next = [...files];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const rows = files.map((item, index) => (
    <Row
      key={item.id}
      item={item}
      index={index}
      count={files.length}
      sortable={canSort}
      onMove={move}
      onRemove={onRemove}
    />
  ));
  const listClass = "divide-y divide-border overflow-hidden rounded-card border border-border";
  if (!canSort) return <ul className={listClass}>{rows}</ul>;
  return (
    <Reorder.Group axis="y" values={files} onReorder={onChange} className={listClass}>
      {rows}
    </Reorder.Group>
  );
}

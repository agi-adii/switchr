import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export type FileKind = "pdf" | "image" | "document" | "video" | "audio" | "data";

const TONE: Record<FileKind, string> = {
  pdf: "text-kind-pdf",
  image: "text-kind-image",
  document: "text-kind-document",
  video: "text-kind-video",
  audio: "text-kind-audio",
  data: "text-kind-data",
};

/** A sheet of paper with a folded corner. The colour says what type of file it is. */
export function FileIcon({
  icon: Icon,
  kind,
  className,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  kind: FileKind;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("relative inline-flex h-12 w-10 shrink-0 items-center justify-center", TONE[kind], className)}
    >
      <svg viewBox="0 0 40 48" className="absolute inset-0 h-full w-full" fill="none">
        <path
          d="M5 1.5h20L34.5 11v31a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 42V4A2.5 2.5 0 0 1 5 1.5Z"
          className="fill-card"
          stroke="currentColor"
          strokeOpacity={0.35}
        />
        <path
          d="M5 1.5h20L34.5 11v31a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 42V4A2.5 2.5 0 0 1 5 1.5Z"
          fill="currentColor"
          fillOpacity={0.07}
        />
        <path
          d="M25 1.5V8.5a2.5 2.5 0 0 0 2.5 2.5h7Z"
          fill="currentColor"
          fillOpacity={0.22}
          stroke="currentColor"
          strokeOpacity={0.55}
          strokeLinejoin="round"
        />
        <rect x="8" y="34" width="14" height="2" rx="1" fill="currentColor" fillOpacity={0.75} />
        <rect x="8" y="38.5" width="9" height="2" rx="1" fill="currentColor" fillOpacity={0.35} />
      </svg>
      <Icon className="relative -mt-2 h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}

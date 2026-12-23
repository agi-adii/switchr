"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A native dialog: the browser keeps keyboard focus inside it, closes it on Escape and
 * returns focus to the button that opened it. Render it only while it should be open.
 */
export function Modal({
  title,
  onClose,
  children,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Otherwise the browser picks the first button, which is Close.
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Only a click on the backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-md rounded-panel border border-border bg-card p-0 text-foreground shadow-pop",
        "max-h-[calc(100dvh-2rem)] backdrop:bg-black/50",
        className
      )}
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-border py-2 pl-5 pr-2">
          <h2 className="type-h3 min-w-0 truncate">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={buttonClass({ variant: "quiet", size: "icon" })}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  );
}

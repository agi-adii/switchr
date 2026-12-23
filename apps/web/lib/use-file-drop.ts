import { useEffect, useState } from "react";

/**
 * Accepts files dropped anywhere on the page, so a near miss doesn't make the browser
 * open the file and leave the site. Returns whether files are being dragged right now.
 */
export function useFileDrop(onFiles: (files: File[]) => void, enabled = true): boolean {
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    // Moving over child elements fires extra enter and leave events, so count them.
    let depth = 0;
    const on = (type: "dragenter" | "dragleave" | "dragover" | "drop", handle: (e: DragEvent) => void) => {
      const listener = (e: DragEvent) => {
        if (e.dataTransfer?.types.includes("Files")) handle(e);
      };
      window.addEventListener(type, listener);
      return () => window.removeEventListener(type, listener);
    };
    const stop = [
      on("dragenter", () => {
        depth++;
        setDragging(enabled);
      }),
      on("dragleave", () => {
        depth = Math.max(0, depth - 1);
        if (depth === 0) setDragging(false);
      }),
      on("dragover", (e) => e.preventDefault()),
      on("drop", (e) => {
        e.preventDefault();
        depth = 0;
        setDragging(false);
        if (enabled) onFiles(Array.from(e.dataTransfer?.files ?? []));
      }),
    ];
    return () => stop.forEach((remove) => remove());
  }, [onFiles, enabled]);

  return dragging;
}

"use client";

import { useCallback, useRef, useState } from "react";
import { FilePlus2 } from "lucide-react";
import { TypeIcon } from "@/components/tool/file-list";
import { ToolGrid } from "@/components/tool-card";
import { buttonClass } from "@/components/ui/button";
import { extensionOf, formatSize, suggestTools } from "@/lib/file-types";
import { setIncomingFiles } from "@/lib/incoming-files";
import { useFileDrop } from "@/lib/use-file-drop";
import { cn } from "@/lib/utils";

/** Drop a file and see the tools that work with it. The file goes along to the chosen tool. */
export function FileFinder() {
  const [files, setFiles] = useState<File[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLHeadingElement>(null);

  const add = useCallback((incoming: File[]) => {
    if (incoming.length === 0) return;
    setFiles(incoming);
    requestAnimationFrame(() => results.current?.focus());
  }, []);
  const dragging = useFileDrop(add);
  const choose = () => input.current?.click();

  const picker = (
    <input
      ref={input}
      type="file"
      multiple
      hidden
      onChange={(e) => {
        add(Array.from(e.target.files ?? []));
        e.target.value = "";
      }}
    />
  );

  if (files.length === 0) {
    return (
      <div className="surface p-3">
        {picker}
        <div
          onClick={choose}
          className={cn(
            "flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-control border-2 border-dashed border-input px-4 py-7 text-center transition-colors",
            dragging ? "border-ink bg-ink/8" : "hover:border-ink hover:bg-muted"
          )}
        >
          <FilePlus2 className="h-10 w-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="type-h2 mt-3 pointer-coarse:hidden">{dragging ? "Let go to add it" : "Drop a file here"}</p>
          <p className="type-h2 mt-3 hidden pointer-coarse:block">Start with a file</p>
          <p className="mt-1 text-sm text-muted-foreground">We&apos;ll show you the tools that work with it.</p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              choose();
            }}
            className={buttonClass({ variant: "primary", size: "lg", className: "mt-5 min-w-52" })}
          >
            Choose a file
          </button>
        </div>
      </div>
    );
  }

  const tools = suggestTools(files.map((file) => file.name)).slice(0, 6);
  const unknown = tools.length <= 1 && files.length === 1 && extensionOf(files[0].name) !== "zip";
  const size = files.reduce((sum, file) => sum + file.size, 0);

  return (
    <div className={cn("surface p-4 text-left sm:p-6", dragging && "ring-2 ring-ink")}>
      {picker}
      <div className="flex items-center gap-3">
        <TypeIcon name={files[0].name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{files.length === 1 ? files[0].name : `${files.length} files`}</p>
          <p className="text-sm text-muted-foreground">{formatSize(size)}</p>
        </div>
        <button type="button" onClick={choose} className={buttonClass()}>
          Change
        </button>
      </div>
      <h2 ref={results} tabIndex={-1} className="type-h3 mt-5 outline-none">
        {unknown
          ? "We can't convert this type of file, but you can pack it into a ZIP"
          : `What do you want to do with ${files.length === 1 ? "it" : "them"}?`}
      </h2>
      <ToolGrid tools={tools} onSelect={() => setIncomingFiles(files)} className="mt-3 lg:grid-cols-2" />
    </div>
  );
}

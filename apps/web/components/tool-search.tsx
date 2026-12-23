"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { FileIcon } from "@/components/file-icon";
import { inputClass } from "@/components/tool/fields";
import { POPULAR_TOOLS, searchTools, type CatalogTool } from "@/lib/tools-catalog";
import { cn } from "@/lib/utils";

const MAX_RESULTS = 8;

/** A search box with a list of matching tools. Arrow keys move, Enter opens. */
export function ToolSearch({
  initialQuery = "",
  inline,
  autoFocus,
  onPick,
}: {
  initialQuery?: string;
  /** Show popular tools before anything is typed, and keep the list in the page flow. */
  inline?: boolean;
  autoFocus?: boolean;
  onPick?: (tool: CatalogTool) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(initialQuery !== "");

  const typed = query.trim() !== "";
  const results = typed ? searchTools(query).slice(0, MAX_RESULTS) : inline ? POPULAR_TOOLS.slice(0, MAX_RESULTS) : [];
  const showList = inline || (open && typed);
  const current = Math.min(active, results.length - 1);

  const pick = (tool: CatalogTool) => {
    setOpen(false);
    onPick?.(tool);
    router.push(tool.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open && !inline) {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (!showList || results.length === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (current + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      setActive(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(results[current]);
    }
  };

  return (
    <div
      className="relative text-left"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-muted-foreground" aria-hidden />
      <input
        type="search"
        role="combobox"
        aria-label="Search tools"
        aria-expanded={showList && results.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={showList && results.length > 0 ? `${id}-${current}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        data-autofocus={autoFocus || undefined}
        value={query}
        placeholder="Search tools, like HEIC to JPG"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={cn(inputClass, "h-12 pl-11 sm:text-base")}
      />
      {showList && (
        <div
          className={cn(
            inline
              ? "mt-3"
              : "absolute inset-x-0 top-full z-20 mt-2 max-h-96 overflow-y-auto rounded-card border border-border bg-card p-2 shadow-pop"
          )}
        >
          {inline && !typed && <p className="px-2 pb-1 text-sm text-muted-foreground">Popular tools</p>}
          <ul id={`${id}-list`} role="listbox" aria-label="Matching tools">
            {results.map((tool, i) => (
              <li
                key={tool.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === current}
                onMouseMove={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(tool)}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-control px-2 py-1.5",
                  i === current && "bg-muted"
                )}
              >
                <FileIcon icon={tool.icon} kind={tool.categories[0]} className="h-10 w-[2.1rem]" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{tool.title}</span>
                  <span className="block text-sm text-muted-foreground">{tool.desc}</span>
                </span>
              </li>
            ))}
          </ul>
          <p role="status" className={results.length > 0 ? "sr-only" : "px-2 py-4 text-sm text-muted-foreground"}>
            {results.length > 0
              ? `${results.length} tools shown`
              : "No tool matches that. Try a file type, such as PDF, HEIC or MP4."}
          </p>
        </div>
      )}
    </div>
  );
}

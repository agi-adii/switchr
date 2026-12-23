"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { ToolGrid } from "@/components/tool-card";
import { inputClass } from "@/components/tool/fields";
import { TOOL_CATEGORIES, TOOLS_CATALOG, searchTools, toolsIn, type ToolCategoryId } from "@/lib/tools-catalog";
import { cn } from "@/lib/utils";

/** Every tool, with a category filter and a search box. Opens with ?q= or ?category= applied. */
export function ToolDirectory({ converters }: { converters?: boolean }) {
  return (
    <Suspense fallback={<Directory converters={converters} />}>
      <DirectoryFromAddress converters={converters} />
    </Suspense>
  );
}

function DirectoryFromAddress({ converters }: { converters?: boolean }) {
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const category = TOOL_CATEGORIES.find(({ id }) => id === params.get("category"))?.id;
  return <Directory key={`${query}|${category}`} converters={converters} startQuery={query} startCategory={category} />;
}

function Directory({
  converters,
  startQuery = "",
  startCategory,
}: {
  /** Only tools that change one file type into another. */
  converters?: boolean;
  startQuery?: string;
  startCategory?: ToolCategoryId;
}) {
  const [query, setQuery] = useState(startQuery);
  const [category, setCategory] = useState(startCategory);

  const listed = (query.trim() ? searchTools(query) : TOOLS_CATALOG).filter(
    (tool) => !converters || (tool.href.startsWith("/convert") && / to |converter/i.test(tool.title))
  );
  const searching = query.trim() !== "";
  const groups = TOOL_CATEGORIES.filter(({ id }) => !category || id === category)
    .map((group) => ({
      ...group,
      // A filtered list shows everything that fits; the full list shows each tool once.
      tools: category
        ? toolsIn(group.id).filter((tool) => listed.includes(tool))
        : listed.filter((tool) => tool.categories[0] === group.id),
    }))
    .filter(({ tools }) => tools.length > 0);
  const found = category ? (groups[0]?.tools ?? []) : listed;

  return (
    <div>
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search tools"
          placeholder="Search, like HEIC to JPG"
          className={cn(inputClass, "h-12 pl-11 sm:text-base")}
        />
      </div>

      <div role="group" aria-label="Category" className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ id: undefined, label: "All" }, ...TOOL_CATEGORIES].map(({ id, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={category === id}
            onClick={() => setCategory(id)}
            className={cn(
              "h-11 shrink-0 rounded-control border px-4 text-sm font-medium transition-colors",
              category === id
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card hover:border-input hover:bg-muted"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <p role="status" className="mt-4 text-sm text-muted-foreground">
        {found.length === 0
          ? "No tool matches that. Try a file type, such as PDF, HEIC or MP4."
          : `${found.length} ${found.length === 1 ? "tool" : "tools"}`}
      </p>

      {searching ? (
        <ToolGrid tools={found} className="mt-4" />
      ) : (
        <div className="mt-6 space-y-10">
          {groups.map(({ id, label, tools }) => (
            <section key={id} aria-labelledby={`category-${id}`}>
              <h2 id={`category-${id}`} className="type-h2 mb-4">
                {label}
              </h2>
              <ToolGrid tools={tools} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

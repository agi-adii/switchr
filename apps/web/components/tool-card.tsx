import Link from "next/link";
import { FileIcon } from "@/components/file-icon";
import type { CatalogTool } from "@/lib/tools-catalog";
import { cn } from "@/lib/utils";

/** A link to one tool: file-shaped icon, name and one short line. */
export function ToolCard({ tool, onClick }: { tool: CatalogTool; onClick?: () => void }) {
  return (
    <Link
      href={tool.href}
      onClick={onClick}
      className="flex h-full flex-col gap-2 rounded-card border border-border bg-card p-3 shadow-card transition-colors hover:border-input hover:bg-muted sm:flex-row sm:items-center sm:gap-4 sm:p-4"
    >
      <FileIcon icon={tool.icon} kind={tool.categories[0]} className="max-sm:h-10 max-sm:w-[2.1rem]" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold sm:text-base">{tool.title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{tool.desc}</span>
      </span>
    </Link>
  );
}

export function ToolGrid({
  tools,
  onSelect,
  className,
}: {
  tools: CatalogTool[];
  onSelect?: (tool: CatalogTool) => void;
  className?: string;
}) {
  return (
    <ul className={cn("grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3", className)}>
      {tools.map((tool) => (
        <li key={tool.id}>
          <ToolCard tool={tool} onClick={onSelect && (() => onSelect(tool))} />
        </li>
      ))}
    </ul>
  );
}

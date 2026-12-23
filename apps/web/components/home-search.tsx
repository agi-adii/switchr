"use client";

import { useSearchParams } from "next/navigation";
import { ToolSearch } from "@/components/tool-search";

/** Search engines link here with /?q=…, so start with those words filled in. */
export function HomeSearch() {
  const query = useSearchParams().get("q") ?? "";
  return <ToolSearch key={query} initialQuery={query} />;
}

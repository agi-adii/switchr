import Link from "next/link";
import { ToolSearch } from "@/components/tool-search";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-24 pt-14 text-center">
      <h1 className="type-h1">This page doesn&apos;t exist</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Search for the tool you need, or browse the full list.</p>
      <ToolSearch />
      <Link href="/tools" className={buttonClass({ className: "mt-4" })}>
        All tools
      </Link>
    </div>
  );
}

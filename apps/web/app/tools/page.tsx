import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolListJsonLd } from "@/components/seo/json-ld";
import { ToolDirectory } from "@/components/tool-directory";
import { pageMetadata } from "@/lib/tool-pages";
import { TOOL_COUNT, TOOLS_CATALOG } from "@/lib/tools-catalog";

export const metadata = pageMetadata({
  path: "/tools",
  title: `All ${TOOL_COUNT} Free Online File & PDF Tools`,
  description:
    "Every Switchr tool in one list: PDF, image, video, audio, document, data and ZIP. Free, no sign-up, and nothing is uploaded.",
  image: { title: "All file tools", subtitle: "PDF, image, video, audio, documents, data and ZIP" },
});

export default function ToolsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 sm:pt-4">
      <ToolListJsonLd name="All file tools" tools={TOOLS_CATALOG} />
      <Breadcrumbs items={[{ label: "All tools" }]} />
      <h1 className="type-h1 mb-5 mt-2">All tools</h1>
      <ToolDirectory />
    </div>
  );
}

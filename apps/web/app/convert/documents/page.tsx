import { StudioHeading, StudioTool } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.documents;
export const metadata = toolMetadata(page);

export default function DocumentConverterPage() {
  return (
    <ToolPage
      page={page}
      heading={<StudioHeading fallback={page.h1} />}
      related={toolsById(["word-to-pdf","ppt-to-pdf","text-to-pdf","merge-pdf"])}
    >
      <StudioTool id="documents" />
    </ToolPage>
  );
}

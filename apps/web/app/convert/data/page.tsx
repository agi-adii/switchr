import { StudioHeading, StudioTool } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.data;
export const metadata = toolMetadata(page);

export default function DataConverterPage() {
  return (
    <ToolPage
      page={page}
      heading={<StudioHeading fallback={page.h1} />}
      related={toolsById(["json-to-csv","csv-to-json","xml-to-json","create-zip"])}
    >
      <StudioTool id="data" />
    </ToolPage>
  );
}

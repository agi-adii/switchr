import { StudioHeading, StudioTool } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.images;
export const metadata = toolMetadata(page);

export default function ImageConverterPage() {
  return (
    <ToolPage
      page={page}
      heading={<StudioHeading fallback={page.h1} />}
      related={toolsById(["smart-compressor","crop-rotate-image","image-to-pdf","heic-to-jpg"])}
    >
      <StudioTool id="images" />
    </ToolPage>
  );
}

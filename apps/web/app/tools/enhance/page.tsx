import { EnhanceTool } from "@/components/tool/enhance-tool";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.enhance;
export const metadata = toolMetadata(page);

export default function EnhancePage() {
  return (
    <ToolPage page={page} related={toolsById(["crop-rotate-image","smart-compressor","image-resizer","heic-to-jpg"])}>
      <EnhanceTool />
    </ToolPage>
  );
}

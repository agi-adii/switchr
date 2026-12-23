import { CropTool } from "@/components/tool/crop-tool";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.crop;
export const metadata = toolMetadata(page);

export default function CropPage() {
  return (
    <ToolPage page={page} related={toolsById(["image-resizer","smart-compressor","ai-photo-enhancer","image-converter"])}>
      <CropTool />
    </ToolPage>
  );
}

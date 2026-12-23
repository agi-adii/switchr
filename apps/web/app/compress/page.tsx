import { CompressTool } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.compress;
export const metadata = toolMetadata(page);

export default function CompressPage() {
  return (
    <ToolPage page={page} related={toolsById(["compress-pdf","image-resizer","jpg-to-webp","crop-rotate-image"])}>
      <CompressTool />
    </ToolPage>
  );
}

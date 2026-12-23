import { PdfTools } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.pdfTools;
export const metadata = toolMetadata(page);

export default function PdfToolsPage() {
  return (
    <ToolPage page={page} related={toolsById(["merge-pdf","split-pdf","compress-pdf","protect-pdf","unlock-pdf","text-to-pdf"])}>
      <PdfTools />
    </ToolPage>
  );
}

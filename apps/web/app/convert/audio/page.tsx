import { StudioHeading, StudioTool } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.audio;
export const metadata = toolMetadata(page);

export default function AudioConverterPage() {
  return (
    <ToolPage
      page={page}
      heading={<StudioHeading fallback={page.h1} />}
      related={toolsById(["mp4-to-mp3","wav-to-mp3","m4a-to-mp3","video-converter"])}
    >
      <StudioTool id="audio" />
    </ToolPage>
  );
}

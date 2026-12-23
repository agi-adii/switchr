import { StudioHeading, StudioTool } from "@/components/tool/studio-tools";
import { ToolPage } from "@/components/tool-page";
import { TOOL_PAGES, toolMetadata } from "@/lib/tool-pages";
import { toolsById } from "@/lib/tools-catalog";

const page = TOOL_PAGES.video;
export const metadata = toolMetadata(page);

export default function VideoConverterPage() {
  return (
    <ToolPage
      page={page}
      heading={<StudioHeading fallback={page.h1} />}
      related={toolsById(["mp4-to-mp3","video-to-gif","mov-to-mp4","audio-converter"])}
    >
      <StudioTool id="video" />
    </ToolPage>
  );
}

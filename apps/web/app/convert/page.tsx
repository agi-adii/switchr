import { Breadcrumbs } from "@/components/breadcrumbs";
import { FileFinder } from "@/components/file-finder";
import { ToolDirectory } from "@/components/tool-directory";
import { pageMetadata } from "@/lib/tool-pages";

export const metadata = pageMetadata({
  path: "/convert",
  title: "Free Online File Converter (PDF, Image, Video)",
  description:
    "Change PDFs, images, videos, audio, documents and data from one format to another, many at once. Free, no sign-up, and nothing is uploaded.",
  image: { title: "File converter", subtitle: "Change images, videos, audio, documents and data to another format" },
});

export default function ConvertPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 sm:pt-4">
      <Breadcrumbs items={[{ label: "Convert" }]} />
      <div className="mx-auto mb-12 mt-2 max-w-3xl">
        <h1 className="type-h1">File converter</h1>
        <p className="mb-5 mt-2 text-muted-foreground sm:text-lg">
          Add a file to see what it can become, or pick a converter below.
        </p>
        <FileFinder />
      </div>
      <ToolDirectory converters />
    </div>
  );
}

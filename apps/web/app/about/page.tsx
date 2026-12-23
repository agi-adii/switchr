import Link from "next/link";
import { TextPage, TextSection } from "@/components/text-page";
import { pageMetadata } from "@/lib/tool-pages";

export const metadata = pageMetadata({
  path: "/about",
  title: "About Switchr – File Tools That Run in Your Browser",
  description:
    "What Switchr is, how it converts files without uploading them, which open-source engines it uses, and how to check it yourself.",
  image: { title: "About Switchr", subtitle: "File tools that run in your browser" },
});

const ENGINES = [
  ["PDF", "pdf-lib and jsPDF create and edit PDFs, PDF.js displays them, and qpdf adds, removes and checks passwords (AES-256)."],
  ["Video and audio", "FFmpeg, compiled to WebAssembly so it can run inside a web page."],
  ["AI photo enlarging", "The Real-ESRGAN model, run by ONNX Runtime. It uses your graphics chip through WebGPU where the browser allows it, and your processor otherwise."],
  ["iPhone photos", "heic2any, which includes the libheif decoder."],
  ["Word files and ZIPs", "docx and JSZip."],
];

export default function AboutPage() {
  return (
    <TextPage
      title="About Switchr"
      intro="Switchr is a set of free file tools that run in your browser. Most converters send your file to a server, work on it there and send it back. Switchr sends the tool to you instead."
    >
      <TextSection id="check" title="How to check that files stay on your device">
        <h3 className="type-h3 mt-5">Without any technical knowledge</h3>
        <ol>
          <li>Open a tool and convert one file. This makes sure the tool itself is loaded.</li>
          <li>Turn off Wi-Fi, or switch on airplane mode.</li>
          <li>In the same tab, convert another file. It still works, so nothing is being sent.</li>
        </ol>
        <h3 className="type-h3 mt-6">With your browser&apos;s own tools, on a computer</h3>
        <ol>
          <li>Press F12, or Cmd + Option + I on a Mac, and open the Network tab.</li>
          <li>Choose a file on Switchr and convert it.</li>
          <li>
            Look at the list. You may see parts of the tool being downloaded. You won&apos;t see a request that sends your
            file.
          </li>
        </ol>
      </TextSection>

      <TextSection title="The one exception">
        <p>
          Send to phone is the only feature that uploads a file. A QR code has to point to something your phone can reach,
          so the finished file is stored for 15 minutes. It never starts by itself: you press the button, then confirm.
          The <Link href="/privacy#phone">privacy policy</Link> has the details.
        </p>
      </TextSection>

      <TextSection title="What it can't do as well">
        <p>
          Your device does all the work, so it sets the limits. Large videos are slow on a phone, and very large files may
          not fit in the browser&apos;s memory. For a two-hour film, a desktop program is the better choice.
        </p>
      </TextSection>

      <TextSection title="What it is built with">
        <p>Switchr relies on open-source software. A tool&apos;s engine is downloaded only when you use that tool.</p>
        <ul>
          {ENGINES.map(([name, text]) => (
            <li key={name}>
              <strong className="font-semibold">{name}:</strong> {text}
            </li>
          ))}
        </ul>
      </TextSection>

      <TextSection title="Who makes it">
        <p>
          Switchr is an independent project by agi-adii. It is free, has no accounts and shows no ads. The{" "}
          <a href="https://github.com/agi-adii/switchr">source code is on GitHub</a>.
        </p>
      </TextSection>
    </TextPage>
  );
}

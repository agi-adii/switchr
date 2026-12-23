import Link from "next/link";
import { TextPage, TextSection } from "@/components/text-page";
import { buttonClass } from "@/components/ui/button";
import { pageMetadata } from "@/lib/tool-pages";

export const metadata = pageMetadata({
  path: "/contact",
  title: "Contact & Format Requests",
  description: "Report a problem with Switchr, ask for a new file format, or look at the source code.",
  image: { title: "Contact", subtitle: "Report a problem or ask for a new format" },
});

export default function ContactPage() {
  return (
    <TextPage title="Contact" intro="Found a file that won't convert, or missing a format? Please tell us.">
      <TextSection title="Report a problem or ask for a format">
        <p>
          Reports go through GitHub, where you need a free account. Say which tool you used, your browser and device, and
          what happened. Reports are public, so don&apos;t attach private files.
        </p>
        <p>
          <a
            href="https://github.com/agi-adii/switchr/issues"
            className={buttonClass({ variant: "primary", size: "lg", className: "mt-2" })}
          >
            Report on GitHub
          </a>
        </p>
      </TextSection>
      <TextSection title="Looking for a quick answer?">
        <p>
          File sizes, privacy and offline use are covered in the <Link href="/faq">questions and answers</Link>.
        </p>
      </TextSection>
    </TextPage>
  );
}

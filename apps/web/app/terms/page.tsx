import Link from "next/link";
import { TextPage, TextSection } from "@/components/text-page";
import { pageMetadata } from "@/lib/tool-pages";

export const metadata = pageMetadata({
  path: "/terms",
  title: "Terms of Service",
  description: "The terms for using Switchr, a free set of file tools that run in your browser.",
  image: { title: "Terms of service", subtitle: "The terms for using Switchr" },
});

export default function TermsPage() {
  return (
    <TextPage title="Terms of service" intro="Please read these terms before you use Switchr.">
      <TextSection title="1. Agreement">
        <p>By using Switchr, you agree to these terms. If you don&apos;t agree with them, please don&apos;t use the site.</p>
      </TextSection>
      <TextSection title="2. How the service works">
        <p>
          Switchr offers tools for converting, compressing and editing files. The tools run on your own device. We don&apos;t
          receive, inspect or store your files, except when you choose Send to phone, which stores a file for 15 minutes as
          described in the <Link href="/privacy#phone">privacy policy</Link>.
        </p>
      </TextSection>
      <TextSection title="3. Permitted use">
        <p>
          Use Switchr only for lawful purposes. You must own the files you process or have permission to use them. You may
          not use Switchr to infringe intellectual property rights or break the law. Don&apos;t remove a password from a
          document unless you are allowed to.
        </p>
      </TextSection>
      <TextSection title="4. No warranty">
        <p>
          Switchr is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, whether
          express, implied or statutory, including warranties of merchantability, fitness for a particular purpose or
          non-infringement.
        </p>
        <p>
          Results depend on your device, its memory and your browser. We don&apos;t guarantee that the site is always
          available or that every file converts without errors. Keep your original files.
        </p>
      </TextSection>
      <TextSection title="5. Limitation of liability">
        <p>
          To the maximum extent permitted by applicable law, Switchr, its developers and its contributors are not liable for
          any indirect, incidental, special, consequential or punitive damages, or for any loss of profits, data or media,
          arising from your access to or use of the site.
        </p>
      </TextSection>
      <p className="text-sm text-muted-foreground">Last updated: December 2026</p>
    </TextPage>
  );
}

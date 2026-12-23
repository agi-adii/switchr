import Link from "next/link";
import { TextPage, TextSection } from "@/components/text-page";
import { pageMetadata } from "@/lib/tool-pages";

export const metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy Policy",
  description:
    "Switchr processes files on your device. No tracking and no accounts. The only upload is Send to phone, and only after you confirm it.",
  image: { title: "Privacy policy", subtitle: "Files are processed on your device" },
});

export default function PrivacyPage() {
  return (
    <TextPage
      title="Privacy policy"
      intro="Your files are processed on your own device. We don't receive them, with one exception that you start yourself: Send to phone."
    >
      <TextSection title="Your files">
        <p>
          When you use a tool, your browser opens the file and does the work in its own memory. The file isn&apos;t sent to
          us or to anyone else. You can <Link href="/about#check">check this yourself</Link>.
        </p>
      </TextSection>

      <TextSection id="phone" title="Send to phone">
        <p>This is the only feature that uploads a file. If you press the button and confirm:</p>
        <ul>
          <li>The finished file, its name and its size are uploaded to our hosting provider, Vercel. The limit is 25 MB.</li>
          <li>You get a QR code and a link. Anyone who has the link can open the file, so share it with care.</li>
          <li>The link stops working after 15 minutes, and the stored copy is set to expire at the same time.</li>
        </ul>
        <p>If you don&apos;t use Send to phone, none of this happens.</p>
      </TextSection>

      <TextSection title="What is stored in your browser">
        <ul>
          <li>
            Your history: the names, types and sizes of up to 30 finished files. You can remove them on the{" "}
            <Link href="/history">History page</Link>.
          </li>
          <li>Your choice of light or dark mode.</li>
          <li>Copies of the pages and tools you have used, so they open faster and work offline.</li>
        </ul>
        <p>This stays on your device. Clearing the site&apos;s data in your browser removes all of it.</p>
      </TextSection>

      <TextSection title="No tracking">
        <p>
          Switchr has no accounts, no ads, no analytics and no tracking cookies. We don&apos;t ask for your name or email
          address.
        </p>
      </TextSection>

      <TextSection title="Hosting">
        <p>
          The site is hosted by Vercel. Like any web host, Vercel handles technical data such as your IP address and the
          pages you request in order to deliver the site and protect it from abuse. Vercel&apos;s own privacy policy covers
          this.
        </p>
      </TextSection>

      <p className="text-sm text-muted-foreground">Last updated: December 2026</p>
    </TextPage>
  );
}

import type { Metadata } from "next";
import { getAbsoluteUrl } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Conversion History",
  alternates: {
    canonical: getAbsoluteUrl("/history"),
  },
  openGraph: {
    title: "Conversion History | Switchr",
    url: getAbsoluteUrl("/history"),
    siteName: "Switchr",
    type: "website",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function HistoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

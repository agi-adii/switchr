import type { Metadata } from "next";
import { getAbsoluteUrl } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Account Settings",
  alternates: {
    canonical: getAbsoluteUrl("/account"),
  },
  openGraph: {
    title: "Account Settings | Switchr",
    url: getAbsoluteUrl("/account"),
    siteName: "Switchr",
    type: "website",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

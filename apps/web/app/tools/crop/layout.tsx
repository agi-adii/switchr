import type { Metadata } from "next";
import { getAbsoluteUrl } from "@/lib/site-config";

const OG_IMAGE =
  "/api/og?title=Free%20Crop%20%26%20Rotate%20Image&subtitle=Crop%2C%20Rotate%20%26%20Flip%20Photos%20Locally%20with%20Zero%20Uploads";

export const metadata: Metadata = {
  title: "Free Online Image Cropper — Crop, Rotate & Flip Photos",
  description:
    "Crop, rotate and flip JPG, PNG, WebP and HEIC photos directly in your browser. Square, 16:9, story and passport presets. 100% private with zero uploads.",
  keywords: [
    "crop image online free",
    "rotate image online",
    "flip image online",
    "crop photo to square",
    "passport photo crop",
    "crop image 16:9",
    "instagram crop 4:5",
    "crop heic photo",
    "image cropper no upload",
    "switchr crop",
  ],
  alternates: {
    canonical: getAbsoluteUrl("/tools/crop"),
  },
  openGraph: {
    title: "Free Online Image Cropper - Crop, Rotate & Flip Photos | Switchr",
    description:
      "Crop, rotate and flip photos in-browser with aspect presets and full-resolution export. Nothing is uploaded.",
    url: getAbsoluteUrl("/tools/crop"),
    siteName: "Switchr",
    type: "website",
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Switchr Crop & Rotate - Free In-Browser Image Cropper",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online Image Cropper - Crop, Rotate & Flip Photos | Switchr",
    description: "Crop, rotate and flip photos directly in your browser with 100% privacy.",
    images: [OG_IMAGE],
  },
};

export default function CropLayout({ children }: { children: React.ReactNode }) {
  return children;
}

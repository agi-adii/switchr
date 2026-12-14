import type { Metadata, Viewport } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { PageMotionWrapper } from "@/components/page-motion-wrapper";
import Link from "next/link";
import { Home, Repeat, Wrench, History } from "lucide-react";
import { PwaProvider } from "@/lib/pwa-context";
import { PwaInstallBanner } from "@/components/pwa-install-banner";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

import { JsonLd } from "@/components/seo/json-ld";
import { SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Switchr",
  title: {
    default: "Free Online File Converter, PDF Tools & AI Upscaler | Switchr",
    template: "%s | Switchr",
  },
  description:
    "Convert, merge, split, compress & protect PDFs, HEIC, WebP, images, video, audio & ZIPs 100% locally in your browser. Free, offline-ready, zero uploads.",
  keywords: [
    "free online file converter",
    "merge pdf online free",
    "split pdf online",
    "compress pdf free",
    "protect pdf password",
    "unlock pdf online",
    "heic to jpg converter",
    "webp to png",
    "png to jpg",
    "image to pdf",
    "pdf to jpg",
    "word to pdf converter",
    "pptx to pdf",
    "ai photo enhancer free",
    "4k image upscaler online",
    "mp4 to mp3 converter",
    "video to gif",
    "mkv to mp4",
    "flac to mp3",
    "json to csv",
    "extract zip online",
    "private browser file converter",
    "switchr",
    "switchrx",
  ],
  authors: [{ name: "Switchr" }],
  creator: "Switchr",
  publisher: "Switchr",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: SITE_URL,
  },
  verification: {
    google: [
      "KY0A2DRa9eMCY5BYLwB-Dy-IFnitn4mHueFzb0lEO-o",
      "tmqaM3yKYddbFFhrHWett8KIfDMxuujgomlHbUN5RL4",
    ],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Switchr",
    title: "Free Online File Converter, PDF Tools & AI Upscaler | Switchr",
    description:
      "Convert, merge, split, compress, and enhance PDFs, HEIC, images, video, audio, and ZIPs 100% locally in your browser. Zero server uploads.",
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "Switchr - Free In-Browser File Converter & PDF Suite",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online File Converter, PDF Tools & AI Upscaler | Switchr",
    description:
      "Convert, merge, split, compress, and enhance PDFs, HEIC, images, video, audio, and ZIPs 100% locally in your browser. Zero server uploads.",
    images: ["/api/og"],
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/logo.svg?v=2", type: "image/svg+xml", sizes: "any" },
      { url: "/favicon.ico?v=2", sizes: "16x16 32x32 48x48" },
      { url: "/icon.png?v=2", type: "image/png", sizes: "48x48" },
      { url: "/icon-192.png?v=2", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png?v=2", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/apple-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
    shortcut: ["/favicon.ico?v=2"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Switchr",
  },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: "#EEF1F6",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head />
      <body
        className={`${inter.variable} ${geistMono.variable} min-h-screen bg-[#EEF1F6] text-[#181A20] font-sans antialiased flex flex-col pb-16 md:pb-0 relative overflow-x-hidden`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          forcedTheme="light"
          disableTransitionOnChange
        >
          <PwaProvider>
            {/* Structured Data for Search Engine Rich Snippets */}
            <JsonLd />

            <Navbar />

            {/* Smooth fluid page transition motion on every route */}
            <PageMotionWrapper>
              <main className="flex-1 relative z-10">{children}</main>
            </PageMotionWrapper>

            <Footer />

            {/* Mobile Bottom Navigation */}
            <nav aria-label="Mobile Navigation" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 flex items-center justify-around py-2.5 px-2">
              <Link
                href="/"
                className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-[#EE5448] transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </Link>
              <Link
                href="/convert"
                className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-[#EE5448] transition-colors"
              >
                <Repeat className="w-4 h-4" />
                <span>Convert</span>
              </Link>
              <Link
                href="/tools"
                className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-[#EE5448] transition-colors"
              >
                <Wrench className="w-4 h-4" />
                <span>All Tools</span>
              </Link>
              <Link
                href="/history"
                className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-[#EE5448] transition-colors"
              >
                <History className="w-4 h-4" />
                <span>History</span>
              </Link>
            </nav>

            {/* PWA Floating Install Banner and Offline Notice */}
            <PwaInstallBanner />

            <Toaster richColors position="top-center" />
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

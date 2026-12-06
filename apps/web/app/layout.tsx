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
  title: {
    default: "Switchr - Free Universal File Converter & PDF Suite",
    template: "%s | Switchr",
  },
  description:
    "Free, lightning-fast in-browser file converter. Convert images, video, audio, PDFs, and docs locally with WebAssembly. Zero uploads and total privacy.",
  keywords: [
    "file converter",
    "free file converter",
    "online file converter",
    "convert files online",
    "image converter",
    "video converter",
    "audio converter",
    "pdf tools",
    "free pdf converter",
    "merge pdf online",
    "compress pdf free",
    "image compressor",
    "video compressor",
    "webp to png",
    "png to jpg",
    "heic to jpg",
    "mp4 to webm",
    "mp3 converter",
    "client-side file converter",
    "webassembly converter",
    "private file converter",
    "switchr",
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
    title: "Switchr - Free Universal File Converter & PDF Suite",
    description:
      "Convert images, videos, audio, documents, and PDFs directly in your browser. 100% free, private, zero server uploads.",
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "Switchr - Universal In-Browser File Converter",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Switchr - Free Universal File Converter & PDF Suite",
    description:
      "Convert images, videos, audio, documents, and PDFs right in your browser. 100% free, private, zero server uploads.",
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
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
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
    <html lang="en" suppressHydrationWarning>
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

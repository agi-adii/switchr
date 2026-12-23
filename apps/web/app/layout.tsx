import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/footer";
import { Navbar, TabBar } from "@/components/navbar";
import { JsonLd } from "@/components/seo/json-ld";
import { ThemedToaster, ThemeProvider } from "@/components/theme-provider";
import { PwaProvider } from "@/lib/pwa-context";
import { SITE_URL } from "@/lib/site-config";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap", preload: false });

const TITLE = "Free Online File Converter & PDF Tools | Switchr";
const DESCRIPTION =
  "Convert, compress, merge, split and protect PDFs, images, video, audio and documents in your browser. Free, no sign-up, and nothing is uploaded.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Switchr",
  title: { default: TITLE, template: "%s | Switchr" },
  description: DESCRIPTION,
  keywords: [
    "free online file converter",
    "merge pdf online free",
    "split pdf online",
    "compress pdf free",
    "protect pdf with password",
    "unlock pdf online",
    "heic to jpg converter",
    "webp to png",
    "image to pdf",
    "pdf to jpg",
    "word to pdf converter",
    "ai photo enhancer free",
    "mp4 to mp3 converter",
    "video to gif",
    "json to csv",
    "extract zip online",
    "file converter without uploading",
    "switchr",
  ],
  authors: [{ name: "Switchr" }],
  creator: "Switchr",
  publisher: "Switchr",
  formatDetection: { email: false, address: false, telephone: false },
  alternates: { canonical: SITE_URL },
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
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/api/og", width: 1200, height: 630, alt: "Switchr - free file tools that run in your browser" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/api/og"] },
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
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Switchr" },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1e26" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col pb-[var(--tabbar)] font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <PwaProvider>
            <JsonLd />
            <a
              href="#main"
              className="sr-only z-50 rounded-control bg-foreground px-4 py-3 text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
            >
              Skip to content
            </a>
            <Navbar />
            <main id="main" className="flex-1">
              {children}
            </main>
            <Footer />
            <TabBar />
            <ThemedToaster />
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

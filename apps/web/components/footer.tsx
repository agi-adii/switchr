import Link from "next/link";
import { ShieldCheck, ExternalLink } from "lucide-react";

function GithubIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-200/90 bg-white text-xs text-slate-600 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          {/* Brand Info */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2">
              <svg className="h-7 w-7" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18 4C11.3726 4 6 9.37258 6 16H14C14 13.7909 15.7909 12 18 12H26V4H18Z" fill="#EE5448" />
                <path d="M18 32C24.6274 32 30 26.6274 30 20H22C22 22.2091 20.2091 24 18 24H10V32H18Z" fill="#23272F" />
                <rect x="6" y="16" width="12" height="5" rx="2.5" fill="#EE5448" />
                <rect x="18" y="15" width="12" height="5" rx="2.5" fill="#23272F" />
              </svg>
              <span className="font-extrabold text-[#181A20] text-base tracking-tight">SwitchRX</span>
            </Link>
            <p className="text-slate-600 leading-relaxed text-xs">
              Free, fast, and private file conversion and editing. 100% in-browser WebAssembly processing with zero server uploads.
            </p>
            <div className="flex items-center gap-1.5 text-xs text-[#189B6E] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>100% Client-Side Privacy</span>
            </div>
          </div>

          {/* Popular Converters */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-[#181A20] text-xs uppercase tracking-wider">
              Popular Converters
            </h4>
            <ul className="space-y-1.5 text-xs">
              <li><Link href="/convert/merge-pdf" className="hover:text-[#EE5448] transition-colors">Merge PDF Online</Link></li>
              <li><Link href="/convert/split-pdf" className="hover:text-[#EE5448] transition-colors">Split PDF</Link></li>
              <li><Link href="/convert/docx-to-pdf" className="hover:text-[#EE5448] transition-colors">Word to PDF</Link></li>
              <li><Link href="/convert/pptx-to-pdf" className="hover:text-[#EE5448] transition-colors">PowerPoint to PDF</Link></li>
              <li><Link href="/convert/webp-to-png" className="hover:text-[#EE5448] transition-colors">WebP to PNG</Link></li>
              <li><Link href="/convert/heic-to-jpg" className="hover:text-[#EE5448] transition-colors">HEIC to JPG</Link></li>
              <li><Link href="/convert" className="hover:text-[#dc4438] font-semibold text-[#EE5448]">All Supported Formats &rarr;</Link></li>
            </ul>
          </div>

          {/* PDF & Tools */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-[#181A20] text-xs uppercase tracking-wider">
              Specialized Tools
            </h4>
            <ul className="space-y-1.5 text-xs">
              <li><Link href="/pdf-tools" className="hover:text-[#EE5448] transition-colors">PDF Management Suite</Link></li>
              <li><Link href="/compress" className="hover:text-[#EE5448] transition-colors">Smart File Compressor</Link></li>
              <li><Link href="/tools/enhance" className="hover:text-[#EE5448] transition-colors">AI Photo Enhancer</Link></li>
              <li><Link href="/tools/crop" className="hover:text-[#EE5448] transition-colors">Crop &amp; Rotate Image</Link></li>
              <li><Link href="/tools/archive" className="hover:text-[#EE5448] transition-colors">ZIP Archive Tools</Link></li>
              <li><Link href="/convert/data" className="hover:text-[#EE5448] transition-colors">JSON &amp; CSV Data Studio</Link></li>
              <li><Link href="/tools" className="hover:text-[#dc4438] font-semibold text-[#EE5448]">Tools Directory &rarr;</Link></li>
            </ul>
          </div>

          {/* About & Trust */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-[#181A20] text-xs uppercase tracking-wider">
              Trust &amp; Legal
            </h4>
            <ul className="space-y-1.5 text-xs">
              <li><Link href="/about" className="hover:text-[#EE5448] transition-colors">About &amp; Security</Link></li>
              <li><Link href="/privacy" className="hover:text-[#EE5448] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#EE5448] transition-colors">Terms of Service</Link></li>
              <li><Link href="/faq" className="hover:text-[#EE5448] transition-colors">Frequently Asked Questions</Link></li>
              <li><Link href="/contact" className="hover:text-[#EE5448] transition-colors">Contact &amp; Support</Link></li>
              <li>
                <a
                  href="https://github.com/agi-adii/switchr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#dc4438] inline-flex items-center gap-1 text-[#EE5448] font-medium"
                >
                  <GithubIcon className="w-3.5 h-3.5" />
                  <span>GitHub Repository</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} SwitchRX. 100% free in-browser file conversion and PDF suite.</p>
          <div className="flex items-center gap-2">
            <span>Built by agi-adii</span>
            <span>•</span>
            <Link href="/about" className="hover:text-[#181A20] hover:underline">DevTools Verification Guide</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

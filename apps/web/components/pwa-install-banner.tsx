"use client";

import { useState, useEffect } from "react";
import { usePwa } from "@/lib/pwa-context";
import { motion, AnimatePresence } from "framer-motion";
import { DownloadCloud, X, WifiOff, Sparkles } from "lucide-react";

export function PwaInstallBanner() {
  const { isInstallable, isInstalled, isOffline, promptInstall } = usePwa();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const isDismissed = sessionStorage.getItem("switchr_pwa_banner_dismissed");
      if (!isDismissed && isInstallable && !isInstalled) {
        const timer = setTimeout(() => setDismissed(false), 2500);
        return () => clearTimeout(timer);
      }
    }
  }, [isInstallable, isInstalled]);

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("switchr_pwa_banner_dismissed", "true");
    }
  };

  const handleInstallClick = async () => {
    const success = await promptInstall();
    if (success) {
      setDismissed(true);
    }
  };

  return (
    <>
      {/* Offline Status Notification Pill */}
      <AnimatePresence>
        {isOffline && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#181A20] text-white font-semibold text-xs shadow-lg flex items-center gap-2"
          >
            <WifiOff className="w-4 h-4 text-[#EE5448]" />
            <span>Offline Mode Active — 100% In-Browser Conversion Ready</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PWA Floating Install Prompt */}
      <AnimatePresence>
        {!dismissed && isInstallable && !isInstalled && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 max-w-sm w-[calc(100vw-2rem)] p-4 rounded-xl bg-white border border-slate-200/90 shadow-lg text-[#181A20]"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#EE5448] text-white flex items-center justify-center shrink-0">
                <DownloadCloud className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0 pr-6">
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-bold text-[#181A20]">Install SwitchRX App</h4>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                    Offline Ready
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Install on your device for instant launch from desktop or home screen with offline conversion.
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <button
                    onClick={handleInstallClick}
                    className="px-3.5 py-1.5 rounded-lg bg-[#EE5448] hover:bg-[#dc4438] text-white text-xs font-semibold transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Install Now
                  </button>
                  <button
                    onClick={handleDismiss}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-[#181A20] transition-colors cursor-pointer"
                  >
                    Maybe Later
                  </button>
                </div>
              </div>
              <button
                onClick={handleDismiss}
                className="absolute top-3.5 right-3.5 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Dismiss install prompt"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

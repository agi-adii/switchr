"use client";

import { MonitorDown } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { usePwa } from "@/lib/pwa-context";

/** Shown only when the browser is ready to install the site as an app. */
export function InstallButton() {
  const { isInstallable, isInstalled, promptInstall } = usePwa();
  if (!isInstallable || isInstalled) return null;
  return (
    <button type="button" onClick={() => void promptInstall()} className={buttonClass({ variant: "quiet" })}>
      <MonitorDown className="h-4 w-4" /> Install as an app
    </button>
  );
}

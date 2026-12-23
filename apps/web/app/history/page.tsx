import type { Metadata } from "next";
import { HistoryList } from "@/components/history-list";
import { getAbsoluteUrl } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "History",
  alternates: { canonical: getAbsoluteUrl("/history") },
  robots: { index: false, follow: false },
};

export default function HistoryPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-8 sm:px-6">
      <h1 className="type-h1">History</h1>
      <p className="mt-2 text-muted-foreground">Files you finished in this browser. The list is stored on this device only.</p>
      <div className="mt-6">
        <HistoryList />
      </div>
    </div>
  );
}

"use client";

import { useState, useSyncExternalStore } from "react";
import { Download, Trash2 } from "lucide-react";
import { TypeIcon } from "@/components/tool/file-list";
import { ToolGrid } from "@/components/tool-card";
import { buttonClass } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatSize } from "@/lib/file-types";
import {
  clearHistory,
  deleteHistoryItem,
  getHistory,
  getHistoryFile,
  getServerHistory,
  subscribeHistory,
} from "@/lib/history-store";
import { toolsById } from "@/lib/tools-catalog";
import { downloadBlob } from "@/lib/utils";

const SHORTCUTS = ["jpg-to-pdf", "mp4-to-mp3", "merge-pdf", "compress-pdf", "heic-to-jpg", "protect-pdf"];

const when = (time: number) =>
  new Date(time).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function HistoryList() {
  const items = useSyncExternalStore(subscribeHistory, getHistory, getServerHistory);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="space-y-12">
      {items.length === 0 ? (
        <div className="surface px-5 py-10 text-center">
          <h2 className="type-h2">Nothing here yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            Files you convert show up here, so you can download them again while this tab is open.
          </p>
        </div>
      ) : (
        <section aria-label="Finished files">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {items.length === 1 ? "1 file" : `Last ${items.length} files`}
            </p>
            <button type="button" onClick={() => setConfirming(true)} className={buttonClass()}>
              <Trash2 className="h-4 w-4" /> Clear history
            </button>
          </div>
          <ul className="surface divide-y divide-border">
            {items.map((item) => {
              const file = getHistoryFile(item.id);
              return (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <TypeIcon name={item.fileName} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={item.fileName}>
                      {item.fileName}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {formatSize(item.convertedSize)} · {when(item.timestamp)}
                    </p>
                  </div>
                  {file && (
                    <button
                      type="button"
                      onClick={() => downloadBlob(file, item.fileName)}
                      aria-label={`Download ${item.fileName}`}
                      className={buttonClass({ className: "max-sm:w-11 max-sm:px-0" })}
                    >
                      <Download className="h-4 w-4" />
                      <span className="max-sm:hidden">Download</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteHistoryItem(item.id)}
                    aria-label={`Remove ${item.fileName} from history`}
                    className={buttonClass({ variant: "quiet", size: "icon", className: "-mr-2" })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">
            Your last 10 files can be downloaded again until you close or reload this tab. After that, only the names stay.
          </p>
        </section>
      )}

      <section aria-labelledby="shortcuts">
        <h2 id="shortcuts" className="type-h2 mb-4">
          Start something new
        </h2>
        <ToolGrid tools={toolsById(SHORTCUTS)} />
      </section>

      {confirming && (
        <Modal title="Clear history?" onClose={() => setConfirming(false)}>
          <p>This removes the whole list. Files you already downloaded stay on your device.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={buttonClass()}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                clearHistory();
                setConfirming(false);
              }}
              className={buttonClass({ variant: "primary" })}
            >
              Clear history
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

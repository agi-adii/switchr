/**
 * The list of finished files, kept in this browser only. Details survive a reload;
 * the files themselves are held in memory, so they can be saved again until the tab closes.
 */
export interface HistoryItem {
  id: string;
  fileName: string;
  fromFormat: string;
  toFormat: string;
  originalSize: number;
  convertedSize: number;
  timestamp: number;
}

const STORAGE_KEY = "switchr_conversion_history";
const MAX_ITEMS = 30;
const MAX_FILES = 10;

const recentFiles = new Map<string, Blob>();
const listeners = new Set<() => void>();
const EMPTY: HistoryItem[] = [];
let cache: HistoryItem[] | null = null;

function read(): HistoryItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(items: HistoryItem[]): void {
  cache = items;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private windows can block storage. The list still works until the tab closes.
  }
  listeners.forEach((notify) => notify());
}

// For useSyncExternalStore
export function subscribeHistory(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}
export const getHistory = (): HistoryItem[] => (cache ??= read());
export const getServerHistory = (): HistoryItem[] => EMPTY;

export function saveHistoryItem(item: Omit<HistoryItem, "id" | "timestamp">, file: Blob): void {
  const id = crypto.randomUUID();
  recentFiles.set(id, file);
  for (const oldest of recentFiles.keys()) {
    if (recentFiles.size <= MAX_FILES) break;
    recentFiles.delete(oldest);
  }
  write([{ ...item, id, timestamp: Date.now() }, ...getHistory()].slice(0, MAX_ITEMS));
}

/** The finished file, if it was made since this tab was opened. */
export const getHistoryFile = (id: string): Blob | undefined => recentFiles.get(id);

export function deleteHistoryItem(id: string): void {
  recentFiles.delete(id);
  write(getHistory().filter((item) => item.id !== id));
}

export function clearHistory(): void {
  recentFiles.clear();
  write([]);
}

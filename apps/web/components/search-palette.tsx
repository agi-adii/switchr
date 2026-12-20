"use client";

import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X, ArrowRight } from "lucide-react";
import { TOOLS_CATALOG } from "@/lib/tools-catalog";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const SEARCH_ENTRIES = TOOLS_CATALOG.map((t) => ({
  id: t.id,
  title: t.title,
  category: t.categories[0].toUpperCase(),
  description: t.desc,
  href: t.href,
  color: t.color,
  icon: t.icon,
}));

export function SearchPalette({ isOpen, onClose }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();
  const filtered = SEARCH_ENTRIES.filter((item) => {
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  const handleSelect = (href: string) => {
    onClose();
    setQuery("");
    setActiveIndex(0);
    router.push(href);
  };

  const safeIndex = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((safeIndex + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((safeIndex - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      handleSelect(filtered[safeIndex].href);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 sm:pt-28 px-4 bg-slate-900/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
      >
        {/* Search Header */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200 gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            aria-label="Search tools"
            placeholder="Search tools... (e.g. Merge PDF, HEIC to JPG, AI Enhancer, MP4, JSON)"
            className="w-full bg-transparent text-sm font-medium text-[#181A20] focus:outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-[#181A20] hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.length > 0 ? (
            filtered.map((item, index) => {
              const Icon = item.icon;
              const isActive = index === safeIndex;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => handleSelect(item.href)}
                  onMouseEnter={() => setActiveIndex(index)}
                  ref={isActive ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
                  aria-current={isActive ? "true" : undefined}
                  className={`w-full flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 text-left transition-colors group cursor-pointer ${isActive ? "bg-slate-50" : ""}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#181A20] group-hover:text-[#EE5448] transition-colors">
                          {item.title}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 px-1.5 py-0.5 rounded bg-slate-100">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#EE5448] group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                </button>
              );
            })
          ) : (
            <div className="py-12 text-center text-xs text-slate-500 space-y-1">
              <p className="font-semibold text-[#181A20]">No tools found for &ldquo;{query}&rdquo;</p>
              <p>Try searching for PDF, WebP, HEIC, Compress, Video, Audio, or ZIP</p>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono">
              ESC
            </span>
            <span>to close</span>
            <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono">
              ↵
            </span>
            <span className="hidden sm:inline">to open</span>
          </div>
          <span>{TOOLS_CATALOG.length} client-side tools available</span>
        </div>
      </div>
    </div>
  );
}

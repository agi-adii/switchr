"use client";

import React from "react";
import { motion } from "framer-motion";

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

export interface GlassPillTabsProps<T extends string = string> {
  tabs: TabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}

export function GlassPillTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  layoutId = "glassPillTab",
  className = "",
}: GlassPillTabsProps<T>) {
  return (
    <div
      className={`inline-flex items-center gap-1 p-1.5 rounded-full bg-white border border-slate-200/90 shadow-xs overflow-x-auto max-w-full no-scrollbar ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`relative flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-sm font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-[#EE5448]/40 ${
              isActive
                ? "text-white font-semibold"
                : "text-slate-600 hover:text-[#181A20]"
            }`}
          >
            {isActive && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-[#181A20] shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge && <span className="shrink-0">{tab.badge}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

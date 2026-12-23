"use client";

import { useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/**
 * Two versions of a photo with a divider between them. The divider is a real slider
 * stretched over the picture, so mouse, touch, arrow keys and screen readers all work.
 */
export function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [position, setPosition] = useState(50);
  const [zoomed, setZoomed] = useState(false);
  const picture = "absolute inset-0 h-full w-full object-contain transition-transform";
  const zoom = { transform: zoomed ? "scale(2.5)" : undefined };
  const label = "pointer-events-none absolute top-3 rounded-control bg-black/75 px-2.5 py-1 text-sm text-white";

  return (
    <div>
      <div className="relative aspect-4/3 max-h-[32rem] w-full overflow-hidden rounded-card border border-border bg-neutral-900 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink sm:aspect-16/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after} alt="Your photo after the changes" className={picture} style={zoom} />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          <div className="absolute inset-0 bg-neutral-900" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={before} alt="Your photo before the changes" className={picture} style={zoom} />
        </div>
        <span className={`${label} left-3`}>Before</span>
        <span className={`${label} right-3`}>After</span>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white" style={{ left: `${position}%` }}>
          <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-neutral-400 bg-white text-neutral-900">
            <MoveHorizontal className="h-5 w-5" aria-hidden />
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          aria-label="Compare before and after"
          onChange={(e) => setPosition(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
      <button
        type="button"
        aria-pressed={zoomed}
        onClick={() => setZoomed((z) => !z)}
        className={buttonClass({ variant: "quiet", className: "mt-1" })}
      >
        {zoomed ? "Show the whole photo" : "Zoom in"}
      </button>
    </div>
  );
}

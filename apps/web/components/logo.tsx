/** The Switchr mark and name. The dark half follows the theme. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden>
        <path d="M18 4C11.3726 4 6 9.37258 6 16H14C14 13.7909 15.7909 12 18 12H26V4H18Z" className="fill-brand" />
        <path
          d="M18 32C24.6274 32 30 26.6274 30 20H22C22 22.2091 20.2091 24 18 24H10V32H18Z"
          className="fill-brand-contrast"
        />
        <rect x="6" y="16" width="12" height="5" rx="2.5" className="fill-brand" />
        <rect x="18" y="15" width="12" height="5" rx="2.5" className="fill-brand-contrast" />
      </svg>
      <span className="text-lg font-semibold tracking-tight">Switchr</span>
    </span>
  );
}

import { cn } from "@/lib/utils";

const VARIANTS = {
  /** The one main action on a screen. */
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary: "border border-border bg-card text-foreground hover:border-input hover:bg-muted",
  quiet: "text-muted-foreground hover:bg-muted hover:text-foreground",
} as const;

const SIZES = {
  md: "h-11 px-4 text-sm",
  lg: "h-13 px-6 text-base",
  icon: "h-11 w-11",
} as const;

/** Shared look for buttons and links that act like buttons. Every size is at least 44px tall. */
export function buttonClass({
  variant = "secondary",
  size = "md",
  className,
}: {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  className?: string;
} = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-medium transition-colors",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    className
  );
}

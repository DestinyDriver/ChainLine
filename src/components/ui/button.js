"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-primary text-white hover:bg-primary-hover border border-primary",
  secondary: "bg-surface text-ink border border-line hover:bg-surface-low",
  ghost: "text-ink-2 hover:bg-surface-low hover:text-ink border border-transparent",
  danger: "bg-surface text-rejected border border-rejected/40 hover:bg-rejected-bg",
  success: "bg-approved text-white border border-approved hover:brightness-95",
};

export function Button({ variant = "secondary", size = "md", className, children, ...props }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded font-medium transition-colors duration-100 disabled:opacity-60 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
        size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[13px]",
        VARIANTS[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Button with loading → success states (adapted from Aceternity "Stateful Button").
 * `state` is "idle" | "loading" | "success".
 */
export function StatefulButton({ state = "idle", children, ...props }) {
  return (
    <Button {...props} disabled={props.disabled || state !== "idle"}>
      <AnimatePresence mode="popLayout" initial={false}>
        {state === "loading" && (
          <motion.span key="l" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          </motion.span>
        )}
        {state === "success" && (
          <motion.span key="s" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Check className="w-3.5 h-3.5" />
          </motion.span>
        )}
      </AnimatePresence>
      <motion.span layout>{children}</motion.span>
    </Button>
  );
}

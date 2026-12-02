"use client";
// Link-based tabs with a sliding active pill (adapted from Aceternity "Tabs").
import Link from "next/link";
import { motion } from "motion/react";

export function AnimatedTabs({ tabs, active, id = "tabs" }) {
  return (
    <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-low border border-line rounded-md w-fit max-w-full overflow-x-auto">
      {tabs.map((t) => {
        const on = t.value === active;
        return (
          <Link
            key={t.value}
            href={t.href}
            scroll={false}
            className={`relative h-7 px-3 rounded text-[12.5px] flex items-center gap-1.5 whitespace-nowrap transition-colors ${on ? "text-ink font-semibold" : "text-ink-2 hover:text-ink"}`}
          >
            {on && (
              <motion.span
                layoutId={`${id}-pill`}
                className="absolute inset-0 rounded bg-surface border border-line shadow-[0_1px_2px_rgba(0,0,0,.05)]"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{t.label}</span>
            {t.count != null && <span className={`relative mono text-[11px] ${on ? "text-primary" : "text-ink-3"}`}>{t.count}</span>}
          </Link>
        );
      })}
    </div>
  );
}

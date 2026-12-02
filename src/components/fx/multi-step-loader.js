"use client";
// Step-by-step progress overlay (adapted from Aceternity "Multi Step Loader").
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";

export function MultiStepLoader({ open, steps, current, failed }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="bg-surface border border-line rounded-md shadow-[var(--shadow-float)] p-6 w-[340px]">
            <ol className="space-y-3">
              {steps.map((s, i) => {
                const done = i < current;
                const now = i === current;
                return (
                  <motion.li
                    key={s}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: i <= current ? 1 : 0.45, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center gap-2.5 text-[13px]"
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-approved" />
                    ) : now && failed ? (
                      <XCircle className="w-4 h-4 text-rejected" />
                    ) : now ? (
                      <Loader2 className="w-4 h-4 text-primary animate-spin" />
                    ) : (
                      <Circle className="w-4 h-4 text-ink-3" />
                    )}
                    <span className={now ? "font-semibold" : done ? "text-ink" : "text-ink-3"}>{s}</span>
                  </motion.li>
                );
              })}
            </ol>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

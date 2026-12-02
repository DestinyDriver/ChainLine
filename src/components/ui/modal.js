"use client";
// Animated modal (adapted from Aceternity "Animated Modal").
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

export function Modal({ open, onClose, title, children, footer, width = 520 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-[#1a1a1a]/30" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.94, rotateX: 18, y: 24 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            style={{ width, perspective: 800 }}
            className="relative max-w-full bg-surface border border-line rounded-md shadow-[var(--shadow-float)]"
          >
            <div className="flex items-center justify-between px-5 h-12 border-b border-line">
              <h2 className="text-[14px] font-semibold">{title}</h2>
              <button onClick={onClose} className="p-1 rounded hover:bg-surface-low text-ink-3" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">{children}</div>
            {footer && <div className="px-5 py-3 border-t border-line flex justify-end gap-2 bg-surface-low rounded-b-md">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

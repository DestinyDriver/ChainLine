"use client";
// "Dynamic island" style toast (inspired by Skiper UI's Dynamic Island):
// a dark pill at the top centre that expands to show the message, then shrinks away.
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";

const ToastContext = createContext(() => {});

const ICONS = {
  success: <CheckCircle2 className="w-4 h-4 text-[#4ade80]" />,
  error: <AlertTriangle className="w-4 h-4 text-[#f87171]" />,
  info: <Info className="w-4 h-4 text-[#93c5fd]" />,
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((message, kind = "success", detail) => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind, detail });
    timer.current = setTimeout(() => setToast(null), kind === "error" ? 6000 : 3600);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[100] pointer-events-none">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.6, borderRadius: 999 }}
              animate={{ opacity: 1, y: 0, scale: 1, borderRadius: 22 }}
              exit={{ opacity: 0, y: -12, scale: 0.7 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-auto bg-[#0f1115] text-white shadow-[0_12px_32px_rgba(0,0,0,.25)] px-4 py-2.5 flex items-start gap-2.5 max-w-[520px]"
              role="status"
            >
              <span className="mt-0.5">{ICONS[toast.kind]}</span>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.12 } }}>
                <p className="text-[13px] font-medium leading-5">{toast.message}</p>
                {toast.detail && <p className="text-[12px] text-white/65 leading-[18px] mono">{toast.detail}</p>}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

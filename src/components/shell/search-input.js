"use client";
// RFI number search with cycling placeholders that vanish on submit
// (adapted from Aceternity "Placeholders And Vanish Input").
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";

const PLACEHOLDERS = ["Search RFI number…", "PKG-1/GSB/0042", "PKG-1/WMM/0015/R1", "PKG-2/EMB/0003"];

export function SearchInput() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [idx, setIdx] = useState(0);
  const [vanishing, setVanishing] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % PLACEHOLDERS.length), 3000);
    return () => clearInterval(t);
  }, []);

  function submit(e) {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    setVanishing(true);
    setTimeout(() => {
      router.push(`/rfis?q=${encodeURIComponent(q)}`);
      setValue("");
      setVanishing(false);
    }, 280);
  }

  return (
    <form onSubmit={submit} className="relative w-full max-w-[320px]">
      <Search className="absolute z-10 left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" />
      <motion.input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        initial={false}
        animate={vanishing ? { opacity: 0, x: 24, filter: "blur(4px)" } : { opacity: 1, x: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.25 }}
        aria-label="Search RFI number"
        className="w-full h-8 pl-8 pr-14 rounded border border-line bg-surface-low text-[13px] mono outline-none focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/25"
      />
      {!value && (
        <div className="absolute left-8 top-1/2 -translate-y-1/2 pointer-events-none overflow-hidden h-5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={idx}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className={`block text-[13px] text-ink-3 ${idx ? "mono" : ""}`}
            >
              {PLACEHOLDERS[idx]}
            </motion.span>
          </AnimatePresence>
        </div>
      )}
      <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-ink-3 border border-line rounded px-1 bg-surface">Enter</kbd>
    </form>
  );
}

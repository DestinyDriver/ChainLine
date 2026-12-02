"use client";
// Drag-and-drop upload over a grid background (adapted from Aceternity "File Upload").
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileSpreadsheet, Upload } from "lucide-react";

export function FileUpload({ onFile, accept = ".csv", file }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);

  function pick(files) {
    const f = files?.[0];
    if (f) onFile(f);
  }

  return (
    <div
      onClick={() => input.current?.click()}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => (e.preventDefault(), setOver(false), pick(e.dataTransfer.files))}
      className={`group relative overflow-hidden rounded-md border border-dashed cursor-pointer transition-colors ${over ? "border-primary bg-primary-container/60" : "border-line-strong bg-surface hover:bg-surface-low"}`}
    >
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => pick(e.target.files)} />
      <div className="absolute inset-0 grid-paper [mask-image:radial-gradient(ellipse_at_center,white,transparent_75%)]" />
      <div className="relative flex flex-col items-center py-10 px-6 text-center">
        <motion.div
          animate={over ? { y: -6, scale: 1.08 } : { y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="w-12 h-12 rounded-md bg-surface border border-line shadow-[0_6px_18px_rgba(31,58,95,.12)] flex items-center justify-center"
        >
          <Upload className="w-5 h-5 text-primary" />
        </motion.div>
        <p className="mt-4 text-[13px] font-semibold">{over ? "Drop to upload" : "Drop a CSV here, or click to browse"}</p>
        <p className="mt-1 text-[12px] text-ink-3">
          Columns: <span className="mono">month, layer, planned_km</span> — e.g. <span className="mono">2026-07, GSB, 2.2</span>
        </p>
        <AnimatePresence>
          {file && (
            <motion.div
              layoutId="uploaded-file"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-5 flex items-center gap-3 bg-surface border border-line rounded px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,.05)]"
            >
              <FileSpreadsheet className="w-4 h-4 text-approved" />
              <span className="text-[12.5px] font-medium">{file.name}</span>
              <span className="mono text-[11px] text-ink-3">{(file.size / 1024).toFixed(1)} KB</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

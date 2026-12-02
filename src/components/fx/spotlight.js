"use client";
// Spotlight beams that sweep in once on mount (adapted from Aceternity "Spotlight New").
import { motion } from "motion/react";

function Beam({ side }) {
  const left = side === "left";
  return (
    <motion.div
      initial={{ opacity: 0, x: left ? -80 : 80 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 1.4, ease: [0.2, 0, 0, 1] }}
      className={`pointer-events-none absolute top-0 h-[120%] w-[56%] ${left ? "left-0" : "right-0"}`}
      style={{ transform: `rotate(${left ? -1 : 1}deg)` }}
    >
      <div
        className="absolute top-0 h-[1100px] w-[560px]"
        style={{
          [left ? "left" : "right"]: 0,
          transform: `translateY(-320px) rotate(${left ? -45 : 45}deg)`,
          background: "radial-gradient(68.54% 68.72% at 55.02% 31.46%, rgba(31,58,95,.16) 0, rgba(31,58,95,.04) 50%, transparent 80%)",
        }}
      />
      <div
        className="absolute top-0 h-[1000px] w-[240px]"
        style={{
          [left ? "left" : "right"]: 0,
          transform: `rotate(${left ? -45 : 45}deg) translate(${left ? "5%" : "-5%"}, -50%)`,
          background: "radial-gradient(50% 50% at 50% 50%, rgba(31,58,95,.10) 0, rgba(31,58,95,.03) 80%, transparent 100%)",
        }}
      />
    </motion.div>
  );
}

export function Spotlight() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <Beam side="left" />
      <Beam side="right" />
    </div>
  );
}

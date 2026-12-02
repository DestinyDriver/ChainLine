"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import { formatChainage, overlaps, parseChainage } from "@/lib/domain/chainage";
import { kmDone, stripSegments } from "@/lib/domain/progress";
import { fmtDate } from "@/lib/format";
import { StatusPill } from "@/components/ui/status-pill";

const FILL = {
  approved: "var(--color-approved-seg)",
  inspection: "var(--color-inspection-seg)",
  rejected: "var(--color-rejected-seg)",
  idle: "url(#hatch)",
};
const LABEL = { approved: "Approved", inspection: "Under inspection", rejected: "Rejected", idle: "Not started" };
const ROW = 30;
const GAP = 12;
const AXIS = 30;
const TICK_STEPS = [50, 100, 250, 500, 1000, 2000, 5000];

function useWidth(ref) {
  const [w, setW] = useState(900);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

export function StripView({ pkg, layers, rfis, initial }) {
  const full = { from: pkg.startM, to: pkg.endM };
  const init = { from: parseChainage(initial.from), to: parseChainage(initial.to) };
  const [view, setView] = useState(init.from != null && init.to != null && init.from < init.to ? init : full);
  const [hover, setHover] = useState(null);
  const [picked, setPicked] = useState(null);
  const boxRef = useRef(null);
  const width = useWidth(boxRef);

  const top = [...layers].sort((a, b) => b.order - a.order); // BC on top
  const byLayer = useMemo(() => Object.fromEntries(layers.map((l) => [l.id, rfis.filter((r) => r.layerId === l.id)])), [layers, rfis]);
  const rows = useMemo(
    () => top.map((l) => ({ layer: l, segments: stripSegments(byLayer[l.id], view.from, view.to), km: kmDone(byLayer[l.id]) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byLayer, view.from, view.to]
  );

  const span = view.to - view.from;
  const x = (m) => ((m - view.from) / span) * width;
  const step = TICK_STEPS.find((s) => span / s <= 40) ?? 5000;
  const ticks = [];
  for (let m = Math.ceil(view.from / step) * step; m <= view.to; m += step) ticks.push(m);
  const labelEvery = ticks.length > 20 ? 2 : 1;
  const height = AXIS + rows.length * (ROW + GAP);

  function zoom(factor) {
    const mid = (view.from + view.to) / 2;
    const half = Math.min(full.to - full.from, Math.max(200, span * factor)) / 2;
    let from = Math.round(mid - half);
    let to = Math.round(mid + half);
    if (from < full.from) [from, to] = [full.from, full.from + (to - from)];
    if (to > full.to) [from, to] = [full.to - (to - from), full.to];
    setView({ from: Math.max(full.from, from), to: Math.min(full.to, to) });
  }

  const pickedRfis = picked
    ? byLayer[picked.layer.id]
        .filter((r) => overlaps({ from: r.fromM, to: r.toM }, picked.seg))
        .sort((a, b) => a.fromM - b.fromM || a.id - b.id)
    : [];

  return (
    <div className="bg-surface border border-line rounded">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line">
        <div className="flex items-center gap-1">
          {[
            ["Full package", full],
            ["9+000 – 12+000", { from: 9000, to: 12000 }],
            ["10+000 – 11+000", { from: 10000, to: 11000 }],
          ].map(([label, v]) => (
            <button
              key={label}
              onClick={() => setView(v)}
              className={`h-7 px-2.5 rounded text-[12px] border ${view.from === v.from && view.to === v.to ? "border-primary bg-primary-container text-primary font-semibold" : "border-line hover:bg-surface-low"}`}
            >
              <span className={label.includes("+") ? "mono" : ""}>{label}</span>
            </button>
          ))}
          <span className="w-px h-5 bg-line mx-1.5" />
          <button onClick={() => zoom(0.5)} className="h-7 w-7 rounded border border-line hover:bg-surface-low flex items-center justify-center" aria-label="Zoom in">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => zoom(2)} className="h-7 w-7 rounded border border-line hover:bg-surface-low flex items-center justify-center" aria-label="Zoom out">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-[12px] text-ink-2">
          Showing <span className="mono font-medium text-ink">{formatChainage(view.from)} – {formatChainage(view.to)}</span>
          <span className="text-ink-3"> · drag on the overview below to zoom</span>
        </p>
      </div>

      {/* Strip */}
      <div className="grid grid-cols-[92px_minmax(0,1fr)_84px] gap-x-3 px-4 pt-4 pb-2">
        <div style={{ paddingTop: AXIS }}>
          {rows.map(({ layer }) => (
            <div key={layer.id} className="flex items-center text-[12.5px] font-medium" style={{ height: ROW, marginBottom: GAP }}>
              {layer.name}
            </div>
          ))}
        </div>

        <div ref={boxRef} className="relative min-w-0">
          <svg width={width} height={height} className="block overflow-visible select-none" onMouseLeave={() => setHover(null)}>
            <defs>
              <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#ECECE8" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="#DCDBD6" strokeWidth="1.5" />
              </pattern>
            </defs>
            {ticks.map((m, i) => (
              <g key={m}>
                <line x1={x(m)} x2={x(m)} y1={AXIS - (i % labelEvery === 0 ? 8 : 4)} y2={height - GAP} stroke="#E4E4E0" strokeDasharray={i % labelEvery === 0 ? "" : "2 3"} />
                {i % labelEvery === 0 && (
                  <text x={x(m)} y={AXIS - 12} textAnchor="middle" className="mono" fontSize="10.5" fill="#8A8A85">
                    {formatChainage(m)}
                  </text>
                )}
              </g>
            ))}
            {rows.map(({ layer, segments }, ri) => {
              const y = AXIS + ri * (ROW + GAP);
              return (
                <g key={layer.id}>
                  {segments.map((s) => {
                    const on = picked && picked.layer.id === layer.id && picked.seg.from === s.from;
                    return (
                      <rect
                        key={`${s.from}-${s.to}`}
                        x={x(s.from)}
                        y={y}
                        width={Math.max(1, x(s.to) - x(s.from))}
                        height={ROW}
                        rx={2}
                        fill={FILL[s.status]}
                        stroke={on ? "#1F3A5F" : "#fff"}
                        strokeWidth={on ? 2 : 1}
                        className="cursor-pointer transition-opacity hover:opacity-85"
                        onMouseMove={(e) => setHover({ x: e.clientX, y: e.clientY, layer, seg: s })}
                        onClick={() => setPicked({ layer, seg: s })}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>

        <div style={{ paddingTop: AXIS }}>
          {rows.map(({ layer, km }) => (
            <div key={layer.id} className="flex flex-col justify-center items-end" style={{ height: ROW, marginBottom: GAP }}>
              <span className="mono text-[12.5px] font-semibold">{km.toFixed(2)} km</span>
              <span className="text-[10.5px] text-ink-3">{((km / ((pkg.endM - pkg.startM) / 1000)) * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      </div>

      <Overview pkg={pkg} rfis={byLayer[top[top.length - 1]?.id] ?? []} topRfis={byLayer[top[0]?.id] ?? []} view={view} onChange={setView} />

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 px-4 py-3 border-t border-line text-[12px] text-ink-2">
        {Object.entries(LABEL).map(([k, l]) => (
          <span key={k} className="flex items-center gap-2">
            <span className={`w-4 h-3 rounded-sm ${k === "idle" ? "hatched" : ""}`} style={k === "idle" ? {} : { background: FILL[k] }} />
            {l}
          </span>
        ))}
        <span className="ml-auto text-ink-3">km done counts approved stretches only, overlaps once.</span>
      </div>

      {/* Cursor tooltip (adapted from Aceternity "Tooltip Card") */}
      <AnimatePresence>
        {hover && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            className="fixed z-50 pointer-events-none bg-surface border border-line rounded-md shadow-[var(--shadow-float)] px-3 py-2 min-w-[200px]"
            style={{ left: hover.x + 14, top: hover.y + 14 }}
          >
            <p className="text-[12px] font-semibold">{hover.layer.name}</p>
            <p className="mono text-[12px]">
              {formatChainage(hover.seg.from)} – {formatChainage(hover.seg.to)}
              <span className="text-ink-3"> · {hover.seg.to - hover.seg.from} m</span>
            </p>
            <p className="text-[11.5px] text-ink-2 mt-0.5">{LABEL[hover.seg.status]}</p>
            {hover.seg.rfiIds.length > 0 && (
              <p className="text-[11px] text-ink-3 mt-1 mono">{rfis.filter((r) => hover.seg.rfiIds.includes(r.id)).map((r) => r.number).join(", ")}</p>
            )}
            <p className="text-[10.5px] text-primary mt-1">Click for RFIs</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drawer */}
      <AnimatePresence>
        {picked && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPicked(null)} />
            <motion.aside
              initial={{ x: 420 }}
              animate={{ x: 0 }}
              exit={{ x: 420 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="fixed right-0 top-0 bottom-0 z-50 w-[400px] max-w-full bg-surface border-l border-line shadow-[var(--shadow-float)] flex flex-col"
            >
              <div className="flex items-start justify-between px-5 py-4 border-b border-line">
                <div>
                  <p className="text-[14px] font-semibold">{picked.layer.name}</p>
                  <p className="mono text-[12.5px] text-ink-2">
                    {formatChainage(picked.seg.from)} – {formatChainage(picked.seg.to)} · {LABEL[picked.seg.status]}
                  </p>
                </div>
                <button onClick={() => setPicked(null)} className="p-1 rounded hover:bg-surface-low text-ink-3" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {pickedRfis.length === 0 ? (
                  <p className="p-5 text-[12.5px] text-ink-3">No RFIs raised on this stretch yet.</p>
                ) : (
                  <ul>
                    {pickedRfis.map((r) => (
                      <li key={r.id} className="px-5 py-3 border-b border-line">
                        <div className="flex items-center justify-between gap-2">
                          <Link href={`/rfis/${r.id}`} className="mono text-[12.5px] font-medium text-primary hover:underline">
                            {r.number}
                          </Link>
                          <StatusPill status={r.status} />
                        </div>
                        <p className="mono text-[12px] text-ink-2 mt-1">
                          {formatChainage(r.fromM)} – {formatChainage(r.toM)}
                          {r.approvedFromM != null && <span className="text-approved"> · approved {formatChainage(r.approvedFromM)} – {formatChainage(r.approvedToM)}</span>}
                        </p>
                        <p className="text-[11.5px] text-ink-3 mt-0.5">
                          {r.engineer?.name ?? "Unassigned"} · submitted {fmtDate(r.submittedAt)}
                          {r.decidedAt && ` · decided ${fmtDate(r.decidedAt)}`}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Full-length overview with a draggable selection window (range brush). */
function Overview({ pkg, rfis, topRfis, view, onChange }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const total = pkg.endM - pkg.startM;
  const base = useMemo(() => stripSegments(rfis, pkg.startM, pkg.endM), [rfis, pkg]);
  const topSegs = useMemo(() => stripSegments(topRfis, pkg.startM, pkg.endM), [topRfis, pkg]);
  const pct = (m) => ((m - pkg.startM) / total) * 100;

  function toM(clientX) {
    const r = ref.current.getBoundingClientRect();
    return Math.round((pkg.startM + ((clientX - r.left) / r.width) * total) / 10) * 10;
  }
  function down(e) {
    const m = toM(e.clientX);
    const inside = m > view.from && m < view.to;
    drag.current = inside ? { mode: "move", start: m, view } : { mode: "new", start: m };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    const m = Math.max(pkg.startM, Math.min(pkg.endM, toM(e.clientX)));
    if (d.mode === "new") {
      if (Math.abs(m - d.start) >= 100) onChange({ from: Math.min(m, d.start), to: Math.max(m, d.start) });
    } else {
      const w = d.view.to - d.view.from;
      const from = Math.max(pkg.startM, Math.min(pkg.endM - w, d.view.from + (m - d.start)));
      onChange({ from, to: from + w });
    }
  }

  return (
    <div className="px-4 pb-4 grid grid-cols-[92px_minmax(0,1fr)_84px] gap-x-3 items-center">
      <span className="text-[11px] text-ink-3">Overview</span>
      <div
        ref={ref}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onDoubleClick={() => onChange({ from: pkg.startM, to: pkg.endM })}
        className="relative h-8 rounded-sm overflow-hidden bg-surface-low border border-line cursor-crosshair touch-none"
        title="Drag to select a range · drag the window to pan · double-click to reset"
      >
        {base.map((s) => (
          <div key={`b${s.from}`} className="absolute top-0 h-1/2" style={{ left: `${pct(s.from)}%`, width: `${pct(s.to) - pct(s.from)}%`, background: s.status === "idle" ? "transparent" : FILL[s.status], opacity: 0.55 }} />
        ))}
        {topSegs.map((s) => (
          <div key={`t${s.from}`} className="absolute bottom-0 h-1/2" style={{ left: `${pct(s.from)}%`, width: `${pct(s.to) - pct(s.from)}%`, background: s.status === "idle" ? "transparent" : FILL[s.status], opacity: 0.55 }} />
        ))}
        <div
          className="absolute top-0 bottom-0 border-2 border-primary bg-primary/10 rounded-sm cursor-grab"
          style={{ left: `${pct(view.from)}%`, width: `${Math.max(0.4, pct(view.to) - pct(view.from))}%` }}
        />
      </div>
      <span className="text-[10.5px] text-ink-3 leading-tight">bottom: Emb.<br />top: BC</span>
    </div>
  );
}

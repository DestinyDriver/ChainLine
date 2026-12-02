import { formatChainage } from "@/lib/domain/chainage";

const TONE = {
  approved: "bg-approved-seg",
  missing: "bg-rejected-seg",
  pending: "bg-inspection-seg",
  partly: "bg-partly-seg",
  idle: "hatched",
  selected: "bg-primary",
};

/**
 * A small linear chainage bar. `segments` are { from, to, tone, label? } in metres,
 * drawn inside [from, to]. Used for the layer-rule preview and partial approval.
 */
export function RangeBar({ from, to, segments, height = 14, ticks = true, brackets = [] }) {
  const span = to - from || 1;
  const pct = (m) => `${((m - from) / span) * 100}%`;
  const w = (a, b) => `${((b - a) / span) * 100}%`;
  return (
    <div>
      <div className="relative" style={{ height: brackets.length ? 22 : 0 }}>
        {brackets.map((b) => (
          <div key={`${b.from}-${b.to}`} className="absolute bottom-1 text-center" style={{ left: pct(b.from), width: w(b.from, b.to) }}>
            <span className="text-[10.5px] font-semibold text-rejected whitespace-nowrap mono">{b.label}</span>
            <div className="h-1.5 border-x border-t border-rejected mt-0.5" />
          </div>
        ))}
      </div>
      <div className="relative rounded-sm overflow-hidden hatched" style={{ height }}>
        {segments.map((s, i) => (
          <div key={i} title={s.label} className={`absolute top-0 bottom-0 ${TONE[s.tone]}`} style={{ left: pct(s.from), width: w(s.from, s.to) }} />
        ))}
      </div>
      {ticks && (
        <div className="flex justify-between mt-1 text-[10.5px] text-ink-3 mono">
          <span>{formatChainage(from)}</span>
          <span>{formatChainage(to)}</span>
        </div>
      )}
    </div>
  );
}

"use client";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export const LAYER_COLORS = { EMB: "#8B5E3C", SG: "#D97706", GSB: "#0F766E", WMM: "#2563EB", DBM: "#4F46E5", BC: "#374151" };

const monthLabel = (iso) => new Date(iso).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

function ChartTooltip({ active, payload, label, layers }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-surface border border-line rounded-md shadow-[var(--shadow-float)] px-3 py-2 text-[12px]">
      <p className="font-semibold mb-1">{monthLabel(label)}</p>
      <table>
        <tbody>
          {layers
            .filter((l) => payload.some((p) => p.dataKey.startsWith(l.code + "_")))
            .map((l) => (
              <tr key={l.code}>
                <td className="pr-3">
                  <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: LAYER_COLORS[l.code] }} />
                  {l.name}
                </td>
                <td className="mono text-ink-3 pr-2">plan {row[`${l.code}_planned`]?.toFixed(1)}</td>
                <td className="mono font-medium">{row[`${l.code}_actual`] != null ? `actual ${row[`${l.code}_actual`].toFixed(1)}` : "—"}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProgressChart({ series, layers }) {
  const [on, setOn] = useState(() => new Set(layers.map((l) => l.code)));
  const toggle = (code) =>
    setOn((s) => {
      const n = new Set(s);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n.size ? n : s;
    });

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {layers.map((l) => {
          const active = on.has(l.code);
          return (
            <button
              key={l.code}
              onClick={() => toggle(l.code)}
              className={`h-7 px-2.5 rounded-full border text-[12px] flex items-center gap-1.5 transition-colors ${active ? "border-line-strong bg-surface text-ink" : "border-line bg-surface-low text-ink-3"}`}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: active ? LAYER_COLORS[l.code] : "#C8C8C3" }} />
              {l.name}
            </button>
          );
        })}
        <span className="ml-auto flex items-center gap-4 text-[11.5px] text-ink-3">
          <span className="flex items-center gap-1.5">
            <svg width="22" height="4">
              <line x1="0" y1="2" x2="22" y2="2" stroke="#5F5F5A" strokeWidth="2" strokeDasharray="4 3" />
            </svg>
            Planned
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="22" height="4">
              <line x1="0" y1="2" x2="22" y2="2" stroke="#5F5F5A" strokeWidth="2.5" />
            </svg>
            Actual
          </span>
        </span>
      </div>
      <div className="h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="#EFEFEC" vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fontSize: 11, fill: "#8A8A85" }} axisLine={{ stroke: "#E4E4E0" }} tickLine={false} />
            <YAxis domain={[0, 20]} tick={{ fontSize: 11, fill: "#8A8A85", fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} unit=" km" width={60} />
            <Tooltip content={<ChartTooltip layers={layers} />} />
            {layers
              .filter((l) => on.has(l.code))
              .flatMap((l) => [
                <Line key={`${l.code}p`} type="monotone" dataKey={`${l.code}_planned`} stroke={LAYER_COLORS[l.code]} strokeWidth={1.5} strokeDasharray="5 4" dot={false} strokeOpacity={0.7} isAnimationActive={false} />,
                <Line key={`${l.code}a`} type="monotone" dataKey={`${l.code}_actual`} stroke={LAYER_COLORS[l.code]} strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />,
              ])}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

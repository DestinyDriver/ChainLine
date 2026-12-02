"use client";
// Audit timeline with a beam that grows as you scroll (adapted from Aceternity "Timeline").
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";

const ACTION = {
  create: "Created",
  submit: "Submitted",
  schedule: "Scheduled inspection",
  inspect: "Marked inspected",
  approve: "Approved",
  reject: "Rejected",
  partial: "Partly approved",
  decide: "Decided",
  edit: "Edited draft",
  resubmit: "Resubmitted",
};

const FIELD = { fromM: "from (m)", toM: "to (m)", scheduledFor: "scheduled for", approvedRange: "approved range" };

export function AuditTimeline({ entries }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const height = useTransform(scrollYProgress, [0, 1], ["8%", "100%"]);

  // Group consecutive rows from one action into one event.
  const events = [];
  for (const e of entries) {
    const last = events[events.length - 1];
    if (last && last.action === e.action && last.userName === e.userName && last.at === e.at) last.changes.push(e);
    else events.push({ ...e, changes: [e] });
  }

  return (
    <div ref={ref} className="relative pl-6">
      <div className="absolute left-[7px] top-1 bottom-1 w-px bg-line" />
      <motion.div style={{ height }} className="absolute left-[7px] top-1 w-px bg-gradient-to-b from-primary via-primary to-transparent" />
      <ol className="space-y-4">
        {events.map((ev) => (
          <li key={ev.id} className="relative">
            <span className="absolute -left-6 top-1 w-[15px] h-[15px] rounded-full bg-surface border-2 border-primary" />
            <p className="text-[12.5px]">
              <span className="font-semibold">{ACTION[ev.action] ?? ev.action}</span>
              <span className="text-ink-2"> · {ev.userName}</span>
            </p>
            <p className="text-[11px] text-ink-3 mono">{ev.at}</p>
            <ul className="mt-1 space-y-0.5">
              {ev.changes
                .filter((c) => c.field)
                .map((c) => (
                  <li key={c.id} className="text-[11.5px] text-ink-2">
                    <span className="text-ink-3">{FIELD[c.field] ?? c.field}: </span>
                    {c.oldValue != null && <span className="mono line-through decoration-ink-3/60">{c.oldValue}</span>}
                    {c.oldValue != null && <span className="text-ink-3"> → </span>}
                    <span className="mono text-ink">{c.field === "scheduledFor" ? new Date(c.newValue).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }) : c.newValue}</span>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

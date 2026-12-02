// Progress is worked out only from approved RFIs. Pure functions — no DB.
import { coveredLength, mergeRanges, subtractRanges } from "./chainage";
import { approvedRangeOf, isOpen, STATUS } from "./rfi-rules";

const DAY = 86_400_000;

/** Approved km for one layer, optionally as on a date, counting overlaps once. */
export function kmDone(rfis, asOf) {
  const t = asOf ? new Date(asOf).getTime() : Infinity;
  const ranges = rfis
    .filter((r) => r.decidedAt && new Date(r.decidedAt).getTime() <= t)
    .map(approvedRangeOf)
    .filter(Boolean);
  return coveredLength(ranges) / 1000;
}

const PRIORITY = { approved: 4, inspection: 3, rejected: 2, idle: 1 };

/**
 * Strip segments for one layer between start and end. Each metre gets the
 * strongest status that covers it: approved > under inspection > rejected > not started.
 * Returns contiguous segments { from, to, status, rfiIds }.
 */
export function stripSegments(rfis, start, end) {
  const pieces = [];
  for (const r of rfis) {
    const ok = approvedRangeOf(r);
    if (ok) pieces.push({ ...ok, status: "approved", id: r.id });
    if (isOpen(r)) pieces.push({ from: r.fromM, to: r.toM, status: "inspection", id: r.id });
    if (r.status === STATUS.REJECTED) pieces.push({ from: r.fromM, to: r.toM, status: "rejected", id: r.id });
    if (r.status === STATUS.PARTLY_APPROVED && ok) {
      for (const g of subtractRanges({ from: r.fromM, to: r.toM }, [ok])) pieces.push({ ...g, status: "rejected", id: r.id });
    }
  }
  const cuts = new Set([start, end]);
  for (const p of pieces) {
    if (p.from > start && p.from < end) cuts.add(p.from);
    if (p.to > start && p.to < end) cuts.add(p.to);
  }
  const points = [...cuts].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const covering = pieces.filter((p) => p.from <= a && p.to >= b);
    const status = covering.reduce((best, p) => (PRIORITY[p.status] > PRIORITY[best] ? p.status : best), "idle");
    const ids = [...new Set(covering.map((p) => p.id))];
    const last = out[out.length - 1];
    if (last && last.status === status && last.to === a && sameIds(last.rfiIds, ids)) last.to = b;
    else out.push({ from: a, to: b, status, rfiIds: ids });
  }
  return out;
}

function sameIds(a, b) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

/** Month starts (UTC) from `first` through `last`, inclusive. */
export function monthRange(first, last) {
  const out = [];
  const d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
  while (d <= last) {
    out.push(new Date(d));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return out;
}

function monthEnd(m) {
  return new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1) - 1);
}

/**
 * Planned cumulative km at a moment. Each month's planned km accrues evenly
 * across that month. `plan` = [{ month: Date, plannedKm }].
 */
export function plannedKmAt(plan, at) {
  const t = new Date(at).getTime();
  let total = 0;
  for (const p of plan) {
    const s = new Date(p.month).getTime();
    const e = monthEnd(new Date(p.month)).getTime() + 1;
    if (t >= e) total += p.plannedKm;
    else if (t > s) total += (p.plannedKm * (t - s)) / (e - s);
  }
  return total;
}

/** The moment the plan reached `km` (null if it never does). */
export function planReachedAt(plan, km) {
  if (km <= 0) return plan.length ? new Date(Math.min(...plan.map((p) => new Date(p.month).getTime()))) : null;
  const sorted = [...plan].sort((a, b) => new Date(a.month) - new Date(b.month));
  let total = 0;
  for (const p of sorted) {
    if (p.plannedKm > 0 && total + p.plannedKm >= km - 1e-9) {
      const s = new Date(p.month).getTime();
      const e = monthEnd(new Date(p.month)).getTime() + 1;
      return new Date(s + ((km - total) / p.plannedKm) * (e - s));
    }
    total += p.plannedKm;
  }
  return null;
}

/**
 * Days behind plan: how long ago the plan expected today's actual km.
 * Positive = behind, 0 = on or ahead of plan.
 */
export function daysBehind(plan, actualKm, now = new Date()) {
  const planned = plannedKmAt(plan, now);
  if (actualKm >= planned - 1e-9) return 0;
  const reached = planReachedAt(plan, actualKm);
  if (!reached) return 0;
  return Math.max(0, Math.floor((new Date(now).getTime() - reached.getTime()) / DAY));
}

/** Planned vs actual cumulative km at each month end (actual stops at `now`). */
export function cumulativeSeries(plan, rfis, months, now = new Date()) {
  return months.map((m) => {
    const end = monthEnd(m);
    const at = end > now ? now : end;
    return {
      month: m,
      planned: +plannedKmAt(plan, end).toFixed(2),
      actual: m <= now ? +kmDone(rfis, at).toFixed(2) : null,
    };
  });
}

/**
 * Stretches where a layer was approved over `days` ago but the next layer hasn't
 * started (no open or approved RFI on it). Contiguous pieces are merged.
 */
export function stuckStretches(layer, rfis, nextLayer, nextRfis, now = new Date(), days = 30) {
  if (!nextLayer) return [];
  const cutoff = new Date(now).getTime() - days * DAY;
  const started = nextRfis.filter((r) => isOpen(r) || approvedRangeOf(r)).map((r) => ({ from: r.fromM, to: r.toM }));
  const pieces = [];
  for (const r of rfis) {
    const ok = approvedRangeOf(r);
    if (!ok || !r.decidedAt || new Date(r.decidedAt).getTime() > cutoff) continue;
    for (const g of subtractRanges(ok, started)) pieces.push({ ...g, decidedAt: new Date(r.decidedAt) });
  }
  pieces.sort((a, b) => a.from - b.from);
  const out = [];
  for (const p of pieces) {
    const last = out[out.length - 1];
    if (last && p.from <= last.to) {
      last.to = Math.max(last.to, p.to);
      if (p.decidedAt > last.lastApproved) last.lastApproved = p.decidedAt;
    } else out.push({ from: p.from, to: p.to, lastApproved: p.decidedAt });
  }
  return out.map((s) => ({
    layer: layer.code,
    nextLayer: nextLayer.code,
    from: s.from,
    to: s.to,
    lastApproved: s.lastApproved,
    idleDays: Math.floor((new Date(now).getTime() - s.lastApproved.getTime()) / DAY),
  }));
}

/** RFIs submitted more than `hours` ago and still not inspected. */
export function waitingForInspection(rfis, now = new Date(), hours = 48) {
  const t = new Date(now).getTime();
  return rfis
    .filter((r) => [STATUS.SUBMITTED, STATUS.SCHEDULED].includes(r.status) && r.submittedAt)
    .map((r) => ({ ...r, hoursWaiting: (t - new Date(r.submittedAt).getTime()) / 3_600_000 }))
    .filter((r) => r.hoursWaiting > hours)
    .sort((a, b) => b.hoursWaiting - a.hoursWaiting);
}

export { mergeRanges };

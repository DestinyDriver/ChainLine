// Chainage helpers. All chainages are stored as integer metres; a range is
// half-open [from, to) so 10+000→10+500 and 10+500→11+000 touch but don't overlap.

const CHAINAGE_RE = /^\s*(\d{1,3})\s*\+\s*(\d{1,3})\s*$/;

export function parseChainage(text) {
  if (typeof text === "number" && Number.isInteger(text) && text >= 0) return text;
  const m = CHAINAGE_RE.exec(String(text ?? ""));
  if (!m) return null;
  return Number(m[1]) * 1000 + Number(m[2]);
}

export function formatChainage(metres) {
  const km = Math.floor(metres / 1000);
  const m = metres % 1000;
  return `${km}+${String(m).padStart(3, "0")}`;
}

export function formatRange(r) {
  return `${formatChainage(r.from)} to ${formatChainage(r.to)}`;
}

export function rangeLength(r) {
  return Math.max(0, r.to - r.from);
}

export function isValidRange(r) {
  return Number.isInteger(r?.from) && Number.isInteger(r?.to) && r.from < r.to;
}

export function overlaps(a, b) {
  return a.from < b.to && b.from < a.to;
}

/** Sort and merge overlapping or touching ranges. */
export function mergeRanges(ranges) {
  const sorted = ranges.filter(isValidRange).map((r) => ({ from: r.from, to: r.to })).sort((a, b) => a.from - b.from);
  const out = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.from <= last.to) last.to = Math.max(last.to, r.to);
    else out.push(r);
  }
  return out;
}

/** Total length covered, counting overlaps once. */
export function coveredLength(ranges) {
  return mergeRanges(ranges).reduce((sum, r) => sum + rangeLength(r), 0);
}

/** Parts of `range` not covered by any of `covers` — the gaps. */
export function subtractRanges(range, covers) {
  const gaps = [];
  let cursor = range.from;
  for (const c of mergeRanges(covers)) {
    if (c.to <= cursor) continue;
    if (c.from >= range.to) break;
    if (c.from > cursor) gaps.push({ from: cursor, to: Math.min(c.from, range.to) });
    cursor = Math.max(cursor, c.to);
    if (cursor >= range.to) break;
  }
  if (cursor < range.to) gaps.push({ from: cursor, to: range.to });
  return gaps;
}

/** Parts of `range` that are covered by `covers`. */
export function intersectRanges(range, covers) {
  return mergeRanges(covers)
    .map((c) => ({ from: Math.max(range.from, c.from), to: Math.min(range.to, c.to) }))
    .filter(isValidRange);
}

export function contains(outer, inner) {
  return inner.from >= outer.from && inner.to <= outer.to;
}

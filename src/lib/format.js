const TZ = "Asia/Kolkata";

export function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
}

export function fmtDateTime(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TZ,
  });
}

export function hoursSince(d, now = Date.now()) {
  return d ? (now - new Date(d).getTime()) / 3_600_000 : null;
}

export function fmtAge(d, now = Date.now()) {
  const h = hoursSince(d, now);
  if (h == null) return "—";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 72) return `${Math.round(h)}h`;
  return `${Math.round(h / 24)}d`;
}

export function fmtKm(m, digits = 1) {
  return `${(m / 1000).toFixed(digits)} km`;
}

export function fmtLength(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

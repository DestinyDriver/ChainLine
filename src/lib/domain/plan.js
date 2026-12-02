// Monthly plan CSV parsing/validation. Shared by the upload preview (browser) and the API.
// Expected columns: month (YYYY-MM), layer (code or name), planned_km.

export function validatePlanRows(rows, layers) {
  const byKey = new Map();
  for (const l of layers) {
    byKey.set(l.code.toLowerCase(), l);
    byKey.set(l.name.toLowerCase(), l);
  }
  const seen = new Set();
  return rows.map((raw, i) => {
    const errors = [];
    const monthText = String(raw.month ?? "").trim();
    const layerText = String(raw.layer ?? "").trim();
    const kmText = String(raw.planned_km ?? raw.plannedKm ?? "").trim();

    const mm = /^(\d{4})-(\d{2})$/.exec(monthText);
    let month = null;
    if (!mm || Number(mm[2]) < 1 || Number(mm[2]) > 12) errors.push("month must be YYYY-MM");
    else month = new Date(Date.UTC(Number(mm[1]), Number(mm[2]) - 1, 1));

    const layer = byKey.get(layerText.toLowerCase());
    if (!layer) errors.push(`unknown layer "${layerText}"`);

    const plannedKm = Number(kmText);
    if (kmText === "" || !Number.isFinite(plannedKm)) errors.push("planned_km must be a number");
    else if (plannedKm < 0 || plannedKm > 20) errors.push("planned_km must be between 0 and 20");

    if (month && layer) {
      const key = `${layer.id}:${month.toISOString()}`;
      if (seen.has(key)) errors.push("duplicate month and layer");
      seen.add(key);
    }
    return { line: i + 2, monthText, layerText, kmText, month, layerId: layer?.id, layerCode: layer?.code, plannedKm, errors };
  });
}

/** Cumulative plan per layer must not exceed the package length. */
export function checkPlanTotals(valid, lengthKm) {
  const totals = {};
  for (const r of valid) totals[r.layerCode] = (totals[r.layerCode] ?? 0) + r.plannedKm;
  return Object.entries(totals)
    .filter(([, km]) => km > lengthKm + 1e-9)
    .map(([code, km]) => `${code} plan adds up to ${km.toFixed(2)} km, more than the ${lengthKm} km package`);
}

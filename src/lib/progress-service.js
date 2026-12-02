import "server-only";
import { prisma } from "./db";
import { cumulativeSeries, daysBehind, kmDone, monthRange, plannedKmAt, stuckStretches, waitingForInspection } from "./domain/progress";

/** Everything the progress dashboard needs for one package. */
export async function getDashboard(pkg, now = new Date()) {
  const [layers, rfis, plans] = await Promise.all([
    prisma.layer.findMany({ orderBy: { order: "asc" } }),
    prisma.rfi.findMany({
      where: { packageId: pkg.id },
      select: {
        id: true,
        number: true,
        status: true,
        layerId: true,
        fromM: true,
        toM: true,
        approvedFromM: true,
        approvedToM: true,
        submittedAt: true,
        decidedAt: true,
        engineer: { select: { name: true } },
      },
    }),
    prisma.planEntry.findMany({ where: { packageId: pkg.id }, orderBy: { month: "asc" } }),
  ]);

  const lengthKm = (pkg.endM - pkg.startM) / 1000;
  const byLayer = (id) => rfis.filter((r) => r.layerId === id);
  const planOf = (id) => plans.filter((p) => p.layerId === id);

  const firstMonth = plans[0]?.month ?? now;
  const lastPlan = plans[plans.length - 1]?.month ?? now;
  const months = monthRange(firstMonth, lastPlan > now ? lastPlan : now);

  const kpis = layers.map((l) => {
    const km = kmDone(byLayer(l.id));
    const plan = planOf(l.id);
    return {
      id: l.id,
      code: l.code,
      name: l.name,
      km,
      pct: (km / lengthKm) * 100,
      plannedNow: plannedKmAt(plan, now),
      daysBehind: plan.length ? daysBehind(plan, km, now) : null,
    };
  });

  const series = months.map((m) => ({ month: m.toISOString() }));
  for (const l of layers) {
    const s = cumulativeSeries(planOf(l.id), byLayer(l.id), months, now);
    s.forEach((p, i) => {
      series[i][`${l.code}_planned`] = p.planned;
      series[i][`${l.code}_actual`] = p.actual;
    });
  }

  const stuck = layers
    .flatMap((l, i) => stuckStretches(l, byLayer(l.id), layers[i + 1], layers[i + 1] ? byLayer(layers[i + 1].id) : [], now))
    .sort((a, b) => b.idleDays - a.idleDays);

  const layerById = Object.fromEntries(layers.map((l) => [l.id, l]));
  const waiting = waitingForInspection(rfis, now).map((r) => ({ ...r, layer: layerById[r.layerId].code }));

  return { layers, kpis, series, stuck, waiting, lengthKm, hasPlan: plans.length > 0 };
}

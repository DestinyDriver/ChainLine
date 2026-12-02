import { describe, expect, it } from "vitest";
import {
  cumulativeSeries,
  daysBehind,
  kmDone,
  monthRange,
  plannedKmAt,
  stripSegments,
  stuckStretches,
  waitingForInspection,
} from "../src/lib/domain/progress";

const d = (s) => new Date(s);
const approved = (id, fromM, toM, decidedAt = "2026-06-01") => ({ id, status: "APPROVED", fromM, toM, decidedAt: d(decidedAt) });

describe("km done from approvals", () => {
  it("panel scenario: WMM 10+000–10+500 partly approved to 10+300 → 0.3 km", () => {
    const wmm = [
      { id: 1, status: "PARTLY_APPROVED", fromM: 10000, toM: 10500, approvedFromM: 10000, approvedToM: 10300, decidedAt: d("2026-12-01") },
      { id: 2, status: "DRAFT", fromM: 10300, toM: 10500 },
    ];
    expect(kmDone(wmm)).toBeCloseTo(0.3);
  });
  it("counts overlapping approvals once", () => {
    expect(kmDone([approved(1, 0, 500), approved(2, 300, 800)])).toBeCloseTo(0.8);
  });
  it("ignores open and rejected RFIs", () => {
    expect(kmDone([approved(1, 0, 500), { id: 2, status: "SUBMITTED", fromM: 500, toM: 1000 }, { id: 3, status: "REJECTED", fromM: 1000, toM: 1500, decidedAt: d("2026-06-01") }])).toBeCloseTo(0.5);
  });
  it("km done as on a past date", () => {
    const rfis = [approved(1, 0, 500, "2026-03-10"), approved(2, 500, 1000, "2026-05-10")];
    expect(kmDone(rfis, d("2026-04-01"))).toBeCloseTo(0.5);
    expect(kmDone(rfis, d("2026-06-01"))).toBeCloseTo(1);
  });
});

describe("strip segments", () => {
  it("colours by strongest status and fills the rest as not started", () => {
    const segs = stripSegments(
      [approved(1, 10000, 10500), { id: 2, status: "REJECTED", fromM: 10500, toM: 10700, decidedAt: d("2026-06-01") }, approved(3, 10700, 11000)],
      9500,
      11500
    );
    expect(segs.map((s) => [s.from, s.to, s.status])).toEqual([
      [9500, 10000, "idle"],
      [10000, 10500, "approved"],
      [10500, 10700, "rejected"],
      [10700, 11000, "approved"],
      [11000, 11500, "idle"],
    ]);
  });
  it("approval wins over an older rejection on the same stretch", () => {
    const segs = stripSegments([{ id: 1, status: "REJECTED", fromM: 0, toM: 500, decidedAt: d("2026-01-01") }, approved(2, 0, 500)], 0, 500);
    expect(segs).toEqual([{ from: 0, to: 500, status: "approved", rfiIds: [1, 2] }]);
  });
  it("splits a partly approved RFI into approved and rejected parts", () => {
    const segs = stripSegments([{ id: 1, status: "PARTLY_APPROVED", fromM: 0, toM: 500, approvedFromM: 0, approvedToM: 300, decidedAt: d("2026-01-01") }], 0, 500);
    expect(segs.map((s) => s.status)).toEqual(["approved", "rejected"]);
  });
});

describe("planned vs actual", () => {
  const plan = [
    { month: d("2026-01-01T00:00:00Z"), plannedKm: 3 },
    { month: d("2026-02-01T00:00:00Z"), plannedKm: 3 },
  ];
  it("accrues planned km evenly through the month", () => {
    expect(plannedKmAt(plan, d("2026-01-01T00:00:00Z"))).toBeCloseTo(0);
    expect(plannedKmAt(plan, d("2026-02-01T00:00:00Z"))).toBeCloseTo(3);
    expect(plannedKmAt(plan, d("2026-03-15T00:00:00Z"))).toBeCloseTo(6);
  });
  it("days behind = how long ago the plan expected today's actual", () => {
    // Plan reached 3 km on 1 Feb; on 1 Mar with 3 km actual we are 28 days behind.
    expect(daysBehind(plan, 3, d("2026-03-01T00:00:00Z"))).toBe(28);
  });
  it("is 0 when on or ahead of plan", () => {
    expect(daysBehind(plan, 6, d("2026-02-10T00:00:00Z"))).toBe(0);
  });
  it("builds a monthly cumulative series", () => {
    const months = monthRange(d("2026-01-01T00:00:00Z"), d("2026-02-01T00:00:00Z"));
    const s = cumulativeSeries(plan, [approved(1, 0, 1000, "2026-01-15")], months, d("2026-03-01"));
    expect(s.map((p) => [p.planned, p.actual])).toEqual([
      [3, 1],
      [6, 1],
    ]);
  });
});

describe("stuck stretches and waiting RFIs", () => {
  const sg = { code: "SG" };
  const gsb = { code: "GSB" };
  const now = d("2026-12-01");
  it("lists approved stretches idle for 30+ days with no next-layer RFI", () => {
    const sgRfis = [approved(1, 0, 1000, "2026-09-01"), approved(2, 1000, 1500, "2026-11-25")];
    const gsbRfis = [{ id: 9, status: "SUBMITTED", fromM: 0, toM: 400 }];
    const out = stuckStretches(sg, sgRfis, gsb, gsbRfis, now);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ from: 400, to: 1000, layer: "SG", nextLayer: "GSB", idleDays: 91 });
  });
  it("finds RFIs waiting more than 48h for inspection", () => {
    const rfis = [
      { id: 1, status: "SUBMITTED", submittedAt: d("2026-11-28") },
      { id: 2, status: "SCHEDULED", submittedAt: d("2026-11-30T12:00:00Z") },
      { id: 3, status: "INSPECTED", submittedAt: d("2026-11-01") },
    ];
    expect(waitingForInspection(rfis, now).map((r) => r.id)).toEqual([1]);
  });
});

import { checkPlanTotals, validatePlanRows } from "../src/lib/domain/plan";

describe("monthly plan upload", () => {
  const layers = [
    { id: 1, code: "EMB", name: "Embankment" },
    { id: 3, code: "GSB", name: "GSB" },
  ];
  it("accepts codes or names and parses months", () => {
    const [a, b] = validatePlanRows(
      [
        { month: "2026-07", layer: "gsb", planned_km: "2.2" },
        { month: "2026-07", layer: "Embankment", planned_km: "2.5" },
      ],
      layers
    );
    expect(a.errors).toEqual([]);
    expect(a.layerId).toBe(3);
    expect(a.month.toISOString()).toBe("2026-07-01T00:00:00.000Z");
    expect(b.layerId).toBe(1);
  });
  it("flags bad rows with line numbers", () => {
    const rows = validatePlanRows(
      [
        { month: "July", layer: "XYZ", planned_km: "abc" },
        { month: "2026-07", layer: "GSB", planned_km: "1" },
        { month: "2026-07", layer: "GSB", planned_km: "1" },
      ],
      layers
    );
    expect(rows[0].line).toBe(2);
    expect(rows[0].errors).toHaveLength(3);
    expect(rows[2].errors).toContain("duplicate month and layer");
  });
  it("refuses a plan longer than the package", () => {
    const rows = validatePlanRows(
      Array.from({ length: 9 }, (_, i) => ({ month: `2026-0${i + 1}`, layer: "GSB", planned_km: "2.5" })),
      layers
    );
    expect(checkPlanTotals(rows, 20)[0]).toMatch(/22.50 km/);
  });
});

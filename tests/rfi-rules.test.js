import { describe, expect, it } from "vitest";
import { parseChainage } from "../src/lib/domain/chainage";
import {
  checkLayerRule,
  checkOverlap,
  checkTransition,
  formatRfiNumber,
  splitForPartialApproval,
  TRANSITIONS,
} from "../src/lib/domain/rfi-rules";

const r = (a, b) => ({ from: parseChainage(a), to: parseChainage(b) });
const contractor = { id: 1, role: "CONTRACTOR" };
const engineer = { id: 2, role: "ENGINEER" };
const otherEngineer = { id: 3, role: "ENGINEER" };
const rfi = (status, extra = {}) => ({ id: 10, status, contractorId: 1, engineerId: 2, ...extra });

describe("state machine", () => {
  const happy = [
    ["DRAFT", "submit", contractor, "SUBMITTED"],
    ["SUBMITTED", "schedule", engineer, "SCHEDULED"],
    ["SCHEDULED", "inspect", engineer, "INSPECTED"],
    ["INSPECTED", "approve", engineer, "APPROVED"],
    ["INSPECTED", "reject", engineer, "REJECTED"],
    ["INSPECTED", "partial", engineer, "PARTLY_APPROVED"],
  ];
  it.each(happy)("%s --%s--> %s", (from, action, user, to) => {
    expect(checkTransition(rfi(from), action, user)).toEqual({ ok: true, to });
  });

  it("blocks skipping steps", () => {
    const res = checkTransition(rfi("SUBMITTED"), "approve", engineer);
    expect(res.ok).toBe(false);
    expect(res.code).toBe(409);
    expect(res.reason).toMatch(/inspected/);
  });

  it("blocks the wrong role", () => {
    const res = checkTransition(rfi("INSPECTED"), "approve", contractor);
    expect(res).toMatchObject({ ok: false, code: 403 });
    expect(checkTransition(rfi("DRAFT"), "submit", engineer)).toMatchObject({ ok: false, code: 403 });
  });

  it("blocks an engineer who isn't assigned", () => {
    expect(checkTransition(rfi("INSPECTED"), "approve", otherEngineer)).toMatchObject({ ok: false, code: 403 });
  });

  it("blocks another contractor", () => {
    expect(checkTransition(rfi("DRAFT"), "submit", { id: 99, role: "CONTRACTOR" })).toMatchObject({ ok: false, code: 403 });
  });

  it("blocks acting twice on a decided RFI", () => {
    expect(checkTransition(rfi("APPROVED"), "approve", engineer)).toMatchObject({ ok: false, code: 409 });
    expect(checkTransition(rfi("REJECTED"), "approve", engineer)).toMatchObject({ ok: false, code: 409 });
  });

  it("allows resubmitting a rejected RFI only once", () => {
    expect(checkTransition(rfi("REJECTED"), "resubmit", contractor).ok).toBe(true);
    expect(checkTransition(rfi("REJECTED", { supersededBy: "X/R1" }), "resubmit", contractor).ok).toBe(false);
  });

  it("rejects unknown actions", () => {
    expect(checkTransition(rfi("DRAFT"), "teleport", contractor)).toMatchObject({ ok: false, code: 400 });
  });

  it("no terminal state has an outgoing engineer action", () => {
    for (const s of ["APPROVED", "PARTLY_APPROVED"]) {
      for (const a of Object.keys(TRANSITIONS)) {
        const user = TRANSITIONS[a].role === "ENGINEER" ? engineer : contractor;
        expect(checkTransition(rfi(s), a, user).ok).toBe(false);
      }
    }
  });
});

describe("layer rule along the chainage", () => {
  const gsb = { code: "GSB" };
  const gsbRfis = [
    { id: 1, status: "APPROVED", fromM: 10000, toM: 10500 },
    { id: 2, status: "APPROVED", fromM: 10700, toM: 11000 },
    { id: 3, status: "SUBMITTED", fromM: 10500, toM: 10700 }, // open, not approved
  ];

  it("refuses WMM over a GSB gap and names it (panel scenario)", () => {
    const res = checkLayerRule(r("10+000", "11+000"), gsb, gsbRfis);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("GSB not approved on 10+500 to 10+700");
  });

  it("accepts a range fully approved below", () => {
    expect(checkLayerRule(r("10+000", "10+500"), gsb, gsbRfis).ok).toBe(true);
  });

  it("counts only the approved part of a partly approved RFI", () => {
    const lower = [{ id: 4, status: "PARTLY_APPROVED", fromM: 10000, toM: 10500, approvedFromM: 10000, approvedToM: 10300 }];
    const res = checkLayerRule(r("10+000", "10+500"), gsb, lower);
    expect(res.reason).toBe("GSB not approved on 10+300 to 10+500");
  });

  it("lists several missing stretches", () => {
    const res = checkLayerRule(r("9+800", "11+200"), gsb, gsbRfis);
    expect(res.reason).toBe("GSB not approved on 9+800 to 10+000, 10+500 to 10+700, 11+000 to 11+200");
  });

  it("bottom layer has no rule", () => {
    expect(checkLayerRule(r("0+000", "1+000"), null, []).ok).toBe(true);
  });
});

describe("overlap rule", () => {
  const same = [
    { id: 1, number: "A", status: "SUBMITTED", fromM: 10000, toM: 10500 },
    { id: 2, number: "B", status: "REJECTED", fromM: 11000, toM: 11500 },
    { id: 3, number: "C", status: "PARTLY_APPROVED", fromM: 12000, toM: 12500, approvedFromM: 12000, approvedToM: 12200 },
    { id: 4, number: "D", status: "DRAFT", fromM: 13000, toM: 13500 },
  ];
  it("blocks overlap with an open RFI", () => {
    expect(checkOverlap(r("10+400", "10+600"), same).ok).toBe(false);
  });
  it("allows touching ranges", () => {
    expect(checkOverlap(r("10+500", "10+600"), same).ok).toBe(true);
  });
  it("ignores rejected and draft RFIs", () => {
    expect(checkOverlap(r("11+000", "11+500"), same).ok).toBe(true);
    expect(checkOverlap(r("13+000", "13+500"), same).ok).toBe(true);
  });
  it("only the approved part of a partial approval blocks", () => {
    expect(checkOverlap(r("12+200", "12+500"), same).ok).toBe(true);
    expect(checkOverlap(r("12+100", "12+300"), same).ok).toBe(false);
  });
  it("ignores the RFI itself", () => {
    expect(checkOverlap(r("10+000", "10+500"), same, 1).ok).toBe(true);
  });
});

describe("partial approval", () => {
  it("splits off the rejected tail (panel scenario)", () => {
    const res = splitForPartialApproval(r("10+000", "10+500"), r("10+000", "10+300"));
    expect(res).toEqual({ ok: true, approved: r("10+000", "10+300"), rejected: [r("10+300", "10+500")] });
  });
  it("splits a middle approval into two rejected parts", () => {
    const res = splitForPartialApproval(r("10+000", "11+000"), r("10+200", "10+600"));
    expect(res.rejected).toEqual([r("10+000", "10+200"), r("10+600", "11+000")]);
  });
  it("refuses a stretch outside the range", () => {
    expect(splitForPartialApproval(r("10+000", "10+500"), r("9+900", "10+300")).ok).toBe(false);
  });
  it("refuses the whole range", () => {
    expect(splitForPartialApproval(r("10+000", "10+500"), r("10+000", "10+500")).ok).toBe(false);
  });
  it("refuses an empty stretch", () => {
    expect(splitForPartialApproval(r("10+000", "10+500"), r("10+300", "10+300")).ok).toBe(false);
  });
});

describe("numbering", () => {
  it("formats base and revision numbers", () => {
    expect(formatRfiNumber("PKG-1", "GSB", 42)).toEqual({ baseNumber: "PKG-1/GSB/0042", number: "PKG-1/GSB/0042" });
    expect(formatRfiNumber("PKG-1", "GSB", 42, 1).number).toBe("PKG-1/GSB/0042/R1");
  });
});

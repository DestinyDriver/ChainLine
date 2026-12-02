// Pure RFI rules: state machine, layer order along the chainage, overlaps and
// partial approval. No database access here so every rule is unit-testable.
import { contains, formatRange, isValidRange, overlaps, subtractRanges } from "./chainage";

export const STATUS = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  SCHEDULED: "SCHEDULED",
  INSPECTED: "INSPECTED",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  PARTLY_APPROVED: "PARTLY_APPROVED",
};

export const STATUS_LABEL = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  SCHEDULED: "Scheduled",
  INSPECTED: "Inspected",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PARTLY_APPROVED: "Partly approved",
};

// action → allowed source states, target state and role.
export const TRANSITIONS = {
  submit: { from: [STATUS.DRAFT], to: STATUS.SUBMITTED, role: "CONTRACTOR" },
  schedule: { from: [STATUS.SUBMITTED], to: STATUS.SCHEDULED, role: "ENGINEER" },
  inspect: { from: [STATUS.SCHEDULED], to: STATUS.INSPECTED, role: "ENGINEER" },
  approve: { from: [STATUS.INSPECTED], to: STATUS.APPROVED, role: "ENGINEER" },
  reject: { from: [STATUS.INSPECTED], to: STATUS.REJECTED, role: "ENGINEER" },
  partial: { from: [STATUS.INSPECTED], to: STATUS.PARTLY_APPROVED, role: "ENGINEER" },
  // Resubmitting a rejected RFI creates a new revision; the rejected one stays as history.
  resubmit: { from: [STATUS.REJECTED], to: STATUS.REJECTED, role: "CONTRACTOR" },
};

const OPEN = [STATUS.SUBMITTED, STATUS.SCHEDULED, STATUS.INSPECTED];

/**
 * Check whether `user` may perform `action` on `rfi`.
 * Returns { ok: true, to } or { ok: false, code, reason }.
 */
export function checkTransition(rfi, action, user) {
  const t = TRANSITIONS[action];
  if (!t) return { ok: false, code: 400, reason: `Unknown action "${action}"` };
  if (user.role !== t.role) {
    return { ok: false, code: 403, reason: `Only a ${t.role.toLowerCase()} can ${action} an RFI` };
  }
  if (t.role === "CONTRACTOR" && rfi.contractorId !== user.id) {
    return { ok: false, code: 403, reason: "You can only act on RFIs your company raised" };
  }
  if (t.role === "ENGINEER" && rfi.engineerId && rfi.engineerId !== user.id) {
    return { ok: false, code: 403, reason: "This RFI is assigned to another engineer" };
  }
  if (action === "resubmit" && rfi.supersededBy) {
    return { ok: false, code: 409, reason: `Already resubmitted as ${rfi.supersededBy}` };
  }
  if (!t.from.includes(rfi.status)) {
    return {
      ok: false,
      code: 409,
      reason: `Cannot ${action} an RFI that is ${STATUS_LABEL[rfi.status].toLowerCase()}; allowed only from ${t.from
        .map((s) => STATUS_LABEL[s].toLowerCase())
        .join(" or ")}`,
    };
  }
  return { ok: true, to: t.to };
}

/** The stretch an RFI actually has approved (null if none). */
export function approvedRangeOf(rfi) {
  if (rfi.status === STATUS.APPROVED) return { from: rfi.fromM, to: rfi.toM };
  if (rfi.status === STATUS.PARTLY_APPROVED && rfi.approvedFromM != null) {
    return { from: rfi.approvedFromM, to: rfi.approvedToM };
  }
  return null;
}

/** The stretch an RFI occupies for the overlap rule (open or approved RFIs only). */
export function occupiedRangeOf(rfi) {
  if (OPEN.includes(rfi.status)) return { from: rfi.fromM, to: rfi.toM };
  return approvedRangeOf(rfi);
}

export function isOpen(rfi) {
  return OPEN.includes(rfi.status);
}

/**
 * Layer rule: the layer below must be approved over the whole range.
 * `lowerRfis` are the RFIs of the layer directly below on the same package.
 */
export function checkLayerRule(range, lowerLayer, lowerRfis) {
  if (!lowerLayer) return { ok: true, missing: [] };
  const approved = lowerRfis.map(approvedRangeOf).filter(Boolean);
  const missing = subtractRanges(range, approved);
  if (missing.length === 0) return { ok: true, missing };
  return {
    ok: false,
    missing,
    reason: `${lowerLayer.code} not approved on ${missing.map(formatRange).join(", ")}`,
  };
}

/** Overlap rule: no two open or approved RFIs for the same layer may overlap. */
export function checkOverlap(range, sameLayerRfis, ignoreId) {
  const clashes = sameLayerRfis.filter((r) => {
    if (r.id === ignoreId) return false;
    const occ = occupiedRangeOf(r);
    return occ && overlaps(range, occ);
  });
  if (clashes.length === 0) return { ok: true, clashes };
  return {
    ok: false,
    clashes,
    reason: `Overlaps ${clashes.map((c) => `${c.number} (${formatRange(occupiedRangeOf(c))})`).join(", ")}`,
  };
}

/**
 * Split an RFI range for partial approval.
 * Returns { ok, approved, rejected: [ranges] } — `rejected` becomes new revisions.
 */
export function splitForPartialApproval(range, approved) {
  if (!isValidRange(approved)) return { ok: false, reason: "Approved stretch must have a start before its end" };
  if (!contains(range, approved)) return { ok: false, reason: "Approved stretch must lie inside the RFI range" };
  const rejected = subtractRanges(range, [approved]);
  if (rejected.length === 0) return { ok: false, reason: "That is the whole range — use Approve instead" };
  return { ok: true, approved, rejected };
}

/** Build the next RFI number: PKG-1/GSB/0042 and revision suffix /R1. */
export function formatRfiNumber(packageCode, layerCode, seq, revision = 0) {
  const base = `${packageCode}/${layerCode}/${String(seq).padStart(4, "0")}`;
  return { baseNumber: base, number: revision ? `${base}/R${revision}` : base };
}

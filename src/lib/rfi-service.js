import "server-only";
import { prisma } from "./db";
import { ApiError } from "./api";
import { canSeePackage, packageScope } from "./auth";
import { formatChainage, formatRange } from "./domain/chainage";
import {
  checkLayerRule,
  checkOverlap,
  checkTransition,
  formatRfiNumber,
  splitForPartialApproval,
  STATUS,
  STATUS_LABEL,
} from "./domain/rfi-rules";

const include = {
  package: { select: { id: true, code: true, name: true, contractor: true } },
  layer: { select: { id: true, code: true, name: true, order: true } },
  contractor: { select: { id: true, name: true, company: true } },
  engineer: { select: { id: true, name: true } },
  revisions: { select: { id: true, number: true }, orderBy: { revision: "asc" } },
};

export function serializeRfi(r) {
  return {
    ...r,
    from: formatChainage(r.fromM),
    to: formatChainage(r.toM),
    lengthM: r.toM - r.fromM,
    approvedRange:
      r.approvedFromM != null ? `${formatChainage(r.approvedFromM)} – ${formatChainage(r.approvedToM)}` : null,
    supersededBy: r.status === STATUS.REJECTED ? r.revisions?.[0]?.number ?? null : null,
  };
}

// ---------------------------------------------------------------- reads

export async function listRfis(user, { packageId, layerId, status, q } = {}) {
  const where = { package: packageScope(user) };
  if (packageId) where.packageId = packageId;
  if (layerId) where.layerId = layerId;
  if (status) where.status = status;
  if (q) where.number = { contains: q, mode: "insensitive" };
  const rows = await prisma.rfi.findMany({ where, include, orderBy: [{ updatedAt: "desc" }], take: 500 });
  return rows.map(serializeRfi);
}

export async function getRfi(user, id) {
  const rfi = await prisma.rfi.findUnique({ where: { id }, include: { ...include, parent: { select: { id: true, number: true } } } });
  if (!rfi || !canSeePackage(user, rfi.packageId)) throw new ApiError(404, "RFI not found");
  const [audit, family] = await Promise.all([
    prisma.auditLog.findMany({
      where: { entityType: "Rfi", entityId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.rfi.findMany({
      where: { baseNumber: rfi.baseNumber },
      select: { id: true, number: true, revision: true, status: true, fromM: true, toM: true, updatedAt: true },
      orderBy: [{ revision: "asc" }, { id: "asc" }],
    }),
  ]);
  return {
    rfi: serializeRfi(rfi),
    audit: audit.map((a) => ({ ...a, id: String(a.id), userName: a.user?.name ?? "System" })),
    family: family.map((f) => ({ ...f, range: `${formatChainage(f.fromM)} – ${formatChainage(f.toM)}` })),
  };
}

// ---------------------------------------------------------------- validation

async function lockLayer(tx, packageId, layerId) {
  // Serialises submissions on one package+layer so two overlapping RFIs can't both get in.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${packageId}::int, ${layerId}::int)`;
}

/** Run the layer rule and the overlap rule. Returns { ok, errors[], missing[] }. */
export async function validateRange(db, { packageId, layer, range, ignoreId }) {
  const lower = await db.layer.findFirst({ where: { order: { lt: layer.order } }, orderBy: { order: "desc" } });
  const [lowerRfis, sameRfis] = await Promise.all([
    lower ? db.rfi.findMany({ where: { packageId, layerId: lower.id } }) : [],
    db.rfi.findMany({ where: { packageId, layerId: layer.id } }),
  ]);
  const layerRule = checkLayerRule(range, lower, lowerRfis);
  const overlap = checkOverlap(range, sameRfis, ignoreId);
  const errors = [];
  if (!layerRule.ok) errors.push(`Cannot raise ${layer.code} RFI — ${layerRule.reason}`);
  if (!overlap.ok) errors.push(`${layer.code} RFI ${overlap.reason}`);
  return {
    ok: errors.length === 0,
    errors,
    missing: layerRule.missing.map((m) => ({ ...m, label: formatRange(m) })),
    lowerLayer: lower?.code ?? null,
  };
}

function checkBounds(pkg, range) {
  if (range.from < pkg.startM || range.to > pkg.endM) {
    throw new ApiError(
      400,
      `Chainage must lie within ${pkg.code} (${formatChainage(pkg.startM)} to ${formatChainage(pkg.endM)})`
    );
  }
}

// ---------------------------------------------------------------- audit

function audit(tx, user, rfiId, action, changes = [{}]) {
  return tx.auditLog.createMany({
    data: changes.map((c) => ({
      entityType: "Rfi",
      entityId: rfiId,
      action,
      field: c.field ?? null,
      oldValue: c.old == null ? null : String(c.old),
      newValue: c.new == null ? null : String(c.new),
      userId: user.id,
    })),
  });
}

function diff(before, after, fields) {
  return fields
    .filter((f) => String(before[f] ?? "") !== String(after[f] ?? ""))
    .map((f) => ({ field: f, old: before[f], new: after[f] }));
}

// ---------------------------------------------------------------- writes

async function nextSeq(tx, packageId, layerId) {
  return (await tx.rfi.count({ where: { packageId, layerId, revision: 0 } })) + 1;
}

async function nextRevision(tx, baseNumber) {
  const agg = await tx.rfi.aggregate({ where: { baseNumber }, _max: { revision: true } });
  return (agg._max.revision ?? 0) + 1;
}

export async function createRfi(user, input) {
  if (!canSeePackage(user, input.packageId)) throw new ApiError(403, "You don't hold this package");
  const range = { from: input.fromM, to: input.toM };

  return prisma.$transaction(async (tx) => {
    const [pkg, layer] = await Promise.all([
      tx.package.findUnique({ where: { id: input.packageId } }),
      tx.layer.findUnique({ where: { id: input.layerId } }),
    ]);
    if (!pkg || !layer) throw new ApiError(400, "Unknown package or layer");
    checkBounds(pkg, range);
    await lockLayer(tx, pkg.id, layer.id);

    if (input.submit) {
      const v = await validateRange(tx, { packageId: pkg.id, layer, range });
      if (!v.ok) throw new ApiError(422, v.errors.join(". "), { errors: v.errors, missing: v.missing });
    }

    const { number, baseNumber } = formatRfiNumber(pkg.code, layer.code, await nextSeq(tx, pkg.id, layer.id));
    const rfi = await tx.rfi.create({
      data: {
        number,
        baseNumber,
        packageId: pkg.id,
        layerId: layer.id,
        fromM: range.from,
        toM: range.to,
        description: input.description ?? "",
        contractorId: user.id,
        status: input.submit ? STATUS.SUBMITTED : STATUS.DRAFT,
        submittedAt: input.submit ? new Date() : null,
      },
    });
    await audit(tx, user, rfi.id, "create", [{ field: "range", new: formatRange(range) }]);
    if (input.submit) await audit(tx, user, rfi.id, "submit", [{ field: "status", old: "DRAFT", new: "SUBMITTED" }]);
    return rfi;
  });
}

export async function updateDraft(user, id, input) {
  return prisma.$transaction(async (tx) => {
    const rfi = await tx.rfi.findUnique({ where: { id }, include: { package: true } });
    if (!rfi || !canSeePackage(user, rfi.packageId)) throw new ApiError(404, "RFI not found");
    if (rfi.contractorId !== user.id) throw new ApiError(403, "You can only edit RFIs your company raised");
    if (rfi.status !== STATUS.DRAFT) throw new ApiError(409, "Only drafts can be edited");
    const next = { fromM: input.fromM ?? rfi.fromM, toM: input.toM ?? rfi.toM, description: input.description ?? rfi.description };
    if (next.fromM >= next.toM) throw new ApiError(400, "Start chainage must be before end chainage");
    checkBounds(rfi.package, { from: next.fromM, to: next.toM });
    const changes = diff(rfi, next, ["fromM", "toM", "description"]);
    if (!changes.length) return rfi;
    const updated = await tx.rfi.update({ where: { id }, data: { ...next, version: { increment: 1 } } });
    await audit(tx, user, id, "edit", changes);
    return updated;
  });
}

/** Explain who got there first when an optimistic-lock update loses. */
async function conflictError(tx, id) {
  const [current, last] = await Promise.all([
    tx.rfi.findUnique({ where: { id }, select: { status: true, version: true } }),
    tx.auditLog.findFirst({
      where: { entityType: "Rfi", entityId: id },
      orderBy: { id: "desc" },
      include: { user: { select: { name: true } } },
    }),
  ]);
  const secs = last ? Math.max(1, Math.round((Date.now() - last.createdAt.getTime()) / 1000)) : null;
  const when = secs == null ? "" : secs < 90 ? ` ${secs} second${secs === 1 ? "" : "s"} ago` : ` at ${last.createdAt.toLocaleString("en-IN")}`;
  return new ApiError(
    409,
    `This RFI was ${STATUS_LABEL[current.status].toLowerCase()} by ${last?.user?.name ?? "another user"}${when}. Your action was not applied.`,
    { conflict: true, status: current.status, version: current.version }
  );
}

/**
 * Apply a state-machine action. `version` is the version the user was looking at;
 * if anyone changed the RFI since, the action is refused (two engineers at once).
 */
export async function transitionRfi(user, id, action, payload = {}) {
  return prisma.$transaction(async (tx) => {
    const rfi = await tx.rfi.findUnique({
      where: { id },
      include: { layer: true, package: true, revisions: { select: { number: true }, take: 1 } },
    });
    if (!rfi || !canSeePackage(user, rfi.packageId)) throw new ApiError(404, "RFI not found");

    if (payload.version != null && payload.version !== rfi.version) throw await conflictError(tx, id);

    const check = checkTransition(
      { ...rfi, supersededBy: rfi.revisions[0]?.number ?? null },
      action,
      user
    );
    if (!check.ok) {
      // A state clash right after someone else's change is a concurrency loss, so explain who won.
      if (check.code === 409 && Date.now() - rfi.updatedAt.getTime() < 120_000) throw await conflictError(tx, id);
      throw new ApiError(check.code, check.reason);
    }

    const now = new Date();
    const data = { status: check.to };
    const extra = [];
    let created = [];

    switch (action) {
      case "submit": {
        await lockLayer(tx, rfi.packageId, rfi.layerId);
        const v = await validateRange(tx, { packageId: rfi.packageId, layer: rfi.layer, range: { from: rfi.fromM, to: rfi.toM }, ignoreId: rfi.id });
        if (!v.ok) throw new ApiError(422, v.errors.join(". "), { errors: v.errors, missing: v.missing });
        data.submittedAt = now;
        break;
      }
      case "schedule": {
        const when = payload.scheduledFor ? new Date(payload.scheduledFor) : null;
        if (!when || Number.isNaN(when.getTime())) throw new ApiError(400, "Pick an inspection date and time");
        data.scheduledFor = when;
        data.engineerId = user.id;
        extra.push({ field: "scheduledFor", old: null, new: when.toISOString() }, { field: "engineer", old: null, new: user.name });
        break;
      }
      case "inspect":
        data.inspectedAt = now;
        break;
      case "approve":
        data.decidedAt = now;
        data.decisionNote = payload.note || null;
        break;
      case "reject":
        if (!payload.note?.trim()) throw new ApiError(400, "A reason is required to reject");
        data.decidedAt = now;
        data.decisionNote = payload.note.trim();
        break;
      case "partial": {
        const split = splitForPartialApproval({ from: rfi.fromM, to: rfi.toM }, { from: payload.approvedFromM, to: payload.approvedToM });
        if (!split.ok) throw new ApiError(400, split.reason);
        if (!payload.note?.trim()) throw new ApiError(400, "Give a reason for the rejected part");
        data.decidedAt = now;
        data.decisionNote = payload.note.trim();
        data.approvedFromM = split.approved.from;
        data.approvedToM = split.approved.to;
        extra.push({ field: "approvedRange", old: null, new: formatRange(split.approved) });
        created = split.rejected;
        break;
      }
      case "resubmit":
        break;
    }

    // Optimistic lock: only one concurrent writer can match this version.
    if (action !== "resubmit") {
      const res = await tx.rfi.updateMany({ where: { id, version: rfi.version }, data: { ...data, version: { increment: 1 } } });
      if (res.count === 0) throw await conflictError(tx, id);
      await audit(tx, user, id, action, [{ field: "status", old: rfi.status, new: check.to }, ...extra]);
    }

    const revisions = [];
    // Partial approval: each rejected piece becomes a draft revision for the contractor to correct.
    for (const piece of created) {
      const rev = await nextRevision(tx, rfi.baseNumber);
      const r = await tx.rfi.create({
        data: {
          number: `${rfi.baseNumber}/R${rev}`,
          baseNumber: rfi.baseNumber,
          revision: rev,
          packageId: rfi.packageId,
          layerId: rfi.layerId,
          fromM: piece.from,
          toM: piece.to,
          description: rfi.description,
          contractorId: rfi.contractorId,
          status: STATUS.DRAFT,
          parentId: rfi.id,
        },
      });
      await audit(tx, user, r.id, "create", [{ field: "range", new: formatRange(piece) }, { field: "parent", new: rfi.number }]);
      revisions.push(r.number);
    }

    // Resubmit: the rejected RFI stays as history and a new revision goes straight to Submitted.
    if (action === "resubmit") {
      await lockLayer(tx, rfi.packageId, rfi.layerId);
      const range = { from: rfi.fromM, to: rfi.toM };
      const v = await validateRange(tx, { packageId: rfi.packageId, layer: rfi.layer, range });
      if (!v.ok) throw new ApiError(422, v.errors.join(". "), { errors: v.errors, missing: v.missing });
      const res = await tx.rfi.updateMany({ where: { id, version: rfi.version }, data: { version: { increment: 1 } } });
      if (res.count === 0) throw await conflictError(tx, id);
      const rev = await nextRevision(tx, rfi.baseNumber);
      const r = await tx.rfi.create({
        data: {
          number: `${rfi.baseNumber}/R${rev}`,
          baseNumber: rfi.baseNumber,
          revision: rev,
          packageId: rfi.packageId,
          layerId: rfi.layerId,
          fromM: rfi.fromM,
          toM: rfi.toM,
          description: payload.note?.trim() || rfi.description,
          contractorId: rfi.contractorId,
          status: STATUS.SUBMITTED,
          submittedAt: now,
          parentId: rfi.id,
        },
      });
      await audit(tx, user, id, "resubmit", [{ field: "revision", new: r.number }]);
      await audit(tx, user, r.id, "create", [{ field: "parent", new: rfi.number }]);
      revisions.push(r.number);
      return { id: r.id, number: r.number, revisions };
    }

    return { id, number: rfi.number, status: check.to, revisions };
  });
}

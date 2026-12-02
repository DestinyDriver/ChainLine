// Seeds a realistic 8-month history for three 20 km packages.
// Re-runnable: wipes app tables first (the audit trigger is bypassed by TRUNCATE).
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const DAY = 86_400_000;
const now = new Date();
const daysAgo = (d) => new Date(now.getTime() - d * DAY);

const LAYERS = [
  ["EMB", "Embankment"],
  ["SG", "Subgrade"],
  ["GSB", "GSB"],
  ["WMM", "WMM"],
  ["DBM", "DBM"],
  ["BC", "BC"],
];

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "AuditLog", "PlanEntry", "Rfi", "_PackageUsers", "User", "Package", "Layer" RESTART IDENTITY CASCADE'
  );

  const layers = [];
  for (const [i, [code, name]] of LAYERS.entries()) {
    layers.push(await prisma.layer.create({ data: { code, name, order: i + 1 } }));
  }

  const pkgs = [
    { code: "PKG-1", name: "NH-48 Section · Km 0–20", contractor: "Shree Infra Pvt Ltd" },
    { code: "PKG-2", name: "NH-48 Section · Km 20–40", contractor: "Vardhman Constructions" },
    { code: "PKG-3", name: "SH-17 Bypass · Km 0–20", contractor: "Kaveri Roadways Ltd" },
  ];
  const packages = [];
  for (const p of pkgs) packages.push(await prisma.package.create({ data: { ...p, startM: 0, endM: 20000 } }));
  const [p1, p2, p3] = packages;

  const passwordHash = await bcrypt.hash("password123", 10);
  const mk = (name, email, role, company, pk = []) =>
    prisma.user.create({
      data: { name, email, role, company, passwordHash, packages: { connect: pk.map((p) => ({ id: p.id })) } },
    });

  const admin = await mk("Kavita Nair", "admin@chainline.in", "ADMIN", "Client — NHIDCL");
  const pm = await mk("Anjali Rao", "pm@chainline.in", "PM", "Client — NHIDCL", packages);
  const sharma = await mk("Er. R. Sharma", "r.sharma@chainline.in", "ENGINEER", "Authority Engineer", [p1, p2]);
  const mehta = await mk("Er. A. Mehta", "a.mehta@chainline.in", "ENGINEER", "Authority Engineer", [p1, p3]);
  const iyer = await mk("Er. S. Iyer", "s.iyer@chainline.in", "ENGINEER", "Authority Engineer", [p2, p3]);
  const shree = await mk("Vikram Patil", "shree@chainline.in", "CONTRACTOR", "Shree Infra Pvt Ltd", [p1]);
  const vard = await mk("Rohit Jain", "vardhman@chainline.in", "CONTRACTOR", "Vardhman Constructions", [p2]);
  const kaveri = await mk("Meena Reddy", "kaveri@chainline.in", "CONTRACTOR", "Kaveri Roadways Ltd", [p3]);
  void admin;
  void pm;

  const seq = new Map();
  async function rfi(pkg, layerIdx, fromM, toM, status, { contractor, engineer, approvedAt, extra = {} }) {
    const layer = layers[layerIdx];
    const key = `${pkg.code}/${layer.code}`;
    const n = (seq.get(key) ?? 0) + 1;
    seq.set(key, n);
    const number = `${key}/${String(n).padStart(4, "0")}`;
    const decided = ["APPROVED", "REJECTED", "PARTLY_APPROVED"].includes(status);
    const submittedAt = extra.submittedAt ?? new Date(approvedAt.getTime() - 3 * DAY);
    const row = await prisma.rfi.create({
      data: {
        number,
        baseNumber: number,
        packageId: pkg.id,
        layerId: layer.id,
        fromM,
        toM,
        status,
        description: `${layer.name} work completed between chainages as per approved drawings.`,
        contractorId: contractor.id,
        engineerId: status === "SUBMITTED" ? null : engineer.id,
        submittedAt,
        scheduledFor: status === "SUBMITTED" ? null : new Date(submittedAt.getTime() + DAY),
        inspectedAt: decided || status === "INSPECTED" ? new Date(submittedAt.getTime() + 2 * DAY) : null,
        decidedAt: decided ? approvedAt : null,
        decisionNote: status === "REJECTED" ? "Compaction below 97% MDD at 3 of 5 test points." : decided ? "Field density and levels within tolerance." : null,
        createdAt: new Date(submittedAt.getTime() - 2 * 3600_000),
        ...extra,
      },
    });
    await prisma.auditLog.createMany({
      data: [
        { entityType: "Rfi", entityId: row.id, action: "create", newValue: number, userId: contractor.id, createdAt: row.createdAt },
        { entityType: "Rfi", entityId: row.id, action: "submit", field: "status", oldValue: "DRAFT", newValue: "SUBMITTED", userId: contractor.id, createdAt: submittedAt },
        ...(decided
          ? [{ entityType: "Rfi", entityId: row.id, action: "decide", field: "status", oldValue: "INSPECTED", newValue: status, userId: engineer.id, createdAt: approvedAt }]
          : []),
      ],
    });
    return row;
  }

  // ---- PKG-1: rich history. Approved extents per layer (km), built in 500 m RFIs.
  const start = 240; // days ago the work began
  const extents = [16, 14, 9, 6, 3, 1.5];
  // Days between successive approvals per layer; never faster than the layer below,
  // so each 500 m chunk is always approved after the chunk underneath it.
  let pace = 0;
  for (const [L, km] of extents.entries()) {
    const chunks = Math.round((km * 1000) / 500);
    pace = Math.max(pace, Math.floor((start - 5 - L * 25) / chunks));
    for (let k = 0; k < chunks; k++) {
      const approvedAt = daysAgo(start - (k * pace + L * 25));
      const eng = k % 3 === 0 ? mehta : sharma;
      await rfi(p1, L, k * 500, (k + 1) * 500, "APPROVED", { contractor: shree, engineer: eng, approvedAt });
    }
  }
  // GSB around 10 km — exactly the panel scenario: approved 10+000–10+500 and 10+700–11+000, rejected gap.
  await rfi(p1, 2, 10000, 10500, "APPROVED", { contractor: shree, engineer: sharma, approvedAt: daysAgo(42) });
  await rfi(p1, 2, 10500, 10700, "REJECTED", { contractor: shree, engineer: sharma, approvedAt: daysAgo(40) });
  await rfi(p1, 2, 10700, 11000, "APPROVED", { contractor: shree, engineer: sharma, approvedAt: daysAgo(38) });
  // Open work in progress.
  await rfi(p1, 0, 16000, 16500, "SUBMITTED", { contractor: shree, approvedAt: now, extra: { submittedAt: daysAgo(0.4) } });
  await rfi(p1, 1, 14000, 14500, "SUBMITTED", { contractor: shree, approvedAt: now, extra: { submittedAt: daysAgo(3.2) } });
  await rfi(p1, 2, 9000, 9500, "SCHEDULED", { contractor: shree, engineer: sharma, approvedAt: now, extra: { submittedAt: daysAgo(2.6) } });
  await rfi(p1, 3, 6000, 6500, "INSPECTED", { contractor: shree, engineer: sharma, approvedAt: now, extra: { submittedAt: daysAgo(1.5) } });
  await rfi(p1, 3, 6500, 7000, "SCHEDULED", { contractor: shree, engineer: mehta, approvedAt: now, extra: { submittedAt: daysAgo(1.1) } });
  await rfi(p1, 4, 3000, 3500, "INSPECTED", { contractor: shree, engineer: mehta, approvedAt: now, extra: { submittedAt: daysAgo(0.8) } });

  // ---- PKG-2 and PKG-3: lighter progress.
  for (const [pkg, con, eng, ext] of [
    [p2, vard, iyer, [8, 5, 2.5, 1]],
    [p3, kaveri, mehta, [5, 3, 1, 0]],
  ]) {
    for (const [L, km] of ext.entries()) {
      const chunks = Math.round((km * 1000) / 500);
      for (let k = 0; k < chunks; k++) {
        await rfi(pkg, L, k * 500, (k + 1) * 500, "APPROVED", {
          contractor: con,
          engineer: eng,
          approvedAt: daysAgo(150 - (k * 6 + L * 20)),
        });
      }
    }
  }
  await rfi(p2, 0, 8000, 8500, "SUBMITTED", { contractor: vard, approvedAt: now, extra: { submittedAt: daysAgo(2.4) } });
  await rfi(p3, 1, 3000, 3500, "SCHEDULED", { contractor: kaveri, engineer: mehta, approvedAt: now, extra: { submittedAt: daysAgo(1) } });

  // ---- Monthly plans: each layer starts a month after the one below.
  const rates = [2.5, 2.4, 2.2, 2.0, 1.8, 1.6];
  const first = new Date(Date.UTC(daysAgo(start).getUTCFullYear(), daysAgo(start).getUTCMonth(), 1));
  for (const pkg of [p1, p2, p3]) {
    const factor = pkg === p1 ? 1 : 0.7;
    for (const [L, rate] of rates.entries()) {
      let total = 0;
      for (let m = L; m < 14 && total < 20; m++) {
        const km = Math.min(+(rate * factor).toFixed(2), +(20 - total).toFixed(2));
        total += km;
        const month = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + m, 1));
        await prisma.planEntry.create({ data: { packageId: pkg.id, layerId: layers[L].id, month, plannedKm: km } });
      }
    }
  }

  console.log(`Seeded ${await prisma.rfi.count()} RFIs, ${await prisma.user.count()} users.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

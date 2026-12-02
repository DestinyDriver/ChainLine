import { z } from "zod";
import { ApiError, readJson, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { checkPlanTotals, validatePlanRows } from "@/lib/domain/plan";

const Body = z.object({
  packageId: z.number().int().positive(),
  rows: z.array(z.record(z.any())).min(1).max(500),
});

// Replaces the package's whole monthly plan with the uploaded rows.
export const POST = route(
  async ({ req, user }) => {
    const { packageId, rows } = Body.parse(await readJson(req));
    const [pkg, layers] = await Promise.all([prisma.package.findUnique({ where: { id: packageId } }), prisma.layer.findMany()]);
    if (!pkg) throw new ApiError(404, "Package not found");

    const checked = validatePlanRows(rows, layers);
    const bad = checked.filter((r) => r.errors.length);
    if (bad.length) throw new ApiError(422, `Line ${bad[0].line}: ${bad[0].errors.join(", ")}`, { rowErrors: bad.map((b) => ({ line: b.line, errors: b.errors })) });
    const totals = checkPlanTotals(checked, (pkg.endM - pkg.startM) / 1000);
    if (totals.length) throw new ApiError(422, totals[0]);

    await prisma.$transaction(async (tx) => {
      await tx.planEntry.deleteMany({ where: { packageId } });
      await tx.planEntry.createMany({ data: checked.map((r) => ({ packageId, layerId: r.layerId, month: r.month, plannedKm: r.plannedKm })) });
      await tx.auditLog.create({
        data: { entityType: "Plan", entityId: packageId, action: "import", field: "rows", newValue: String(checked.length), userId: user.id },
      });
    });
    return { ok: true, imported: checked.length };
  },
  { roles: ["PM", "ADMIN"] }
);

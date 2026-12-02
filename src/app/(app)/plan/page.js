import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPackages } from "@/lib/package-context";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { PlanUpload } from "./plan-upload";

export const metadata = { title: "Monthly plan — ChainLine" };

export default async function PlanPage() {
  const user = await requireUser(["PM", "ADMIN"]);
  const { active } = await getPackages(user);
  if (!active) return <EmptyState title="No package" />;
  const [layers, plan] = await Promise.all([
    prisma.layer.findMany({ orderBy: { order: "asc" } }),
    prisma.planEntry.findMany({ where: { packageId: active.id }, include: { layer: true }, orderBy: [{ month: "asc" }, { layer: { order: "asc" } }] }),
  ]);
  const current = plan.map((p) => ({ month: p.month.toISOString().slice(0, 7), layer: p.layer.code, planned_km: p.plannedKm }));

  return (
    <>
      <PageHeader title="Monthly plan" subtitle={`${active.code} · upload km planned per layer per month. The new file replaces the current plan.`} />
      <PlanUpload pkg={{ id: active.id, code: active.code, lengthKm: (active.endM - active.startM) / 1000 }} layers={layers} current={current} />
    </>
  );
}

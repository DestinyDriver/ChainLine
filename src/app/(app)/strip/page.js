import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPackages } from "@/lib/package-context";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { StripView } from "./strip-view";

export const metadata = { title: "Chainage strip — ChainLine" };

export default async function StripPage({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const { active } = await getPackages(user);
  if (!active) return <EmptyState title="No package assigned" />;

  const [layers, rfis] = await Promise.all([
    prisma.layer.findMany({ orderBy: { order: "asc" } }),
    prisma.rfi.findMany({
      where: { packageId: active.id },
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
  ]);

  return (
    <>
      <PageHeader title="Chainage strip" subtitle={`${active.code} · ${active.name} · chainage across, layers bottom to top`} />
      <StripView
        pkg={{ code: active.code, startM: active.startM, endM: active.endM }}
        layers={layers}
        rfis={rfis}
        initial={{ from: sp.from, to: sp.to }}
      />
    </>
  );
}

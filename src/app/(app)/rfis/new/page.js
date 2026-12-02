import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPackages } from "@/lib/package-context";
import { PageHeader } from "@/components/ui/page-header";
import { RaiseRfiForm } from "./raise-rfi-form";

export const metadata = { title: "Raise RFI — ChainLine" };

export default async function NewRfiPage() {
  const user = await requireUser(["CONTRACTOR"]);
  const [{ packages, active }, layers] = await Promise.all([getPackages(user), prisma.layer.findMany({ orderBy: { order: "asc" } })]);
  return (
    <>
      <PageHeader title="Raise new RFI" subtitle="The server checks the layer below is approved over the whole range before it accepts the request." />
      <RaiseRfiForm
        packages={packages.map((p) => ({ id: p.id, code: p.code, name: p.name, startM: p.startM, endM: p.endM }))}
        defaultPackageId={active?.id}
        layers={layers}
      />
    </>
  );
}

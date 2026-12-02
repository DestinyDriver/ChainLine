import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { AdminPanels } from "./admin-panels";

export const metadata = { title: "Admin — ChainLine" };

export default async function AdminPage() {
  const user = await requireUser(["ADMIN"]);
  const [packages, layers, users] = await Promise.all([
    prisma.package.findMany({ orderBy: { code: "asc" }, include: { _count: { select: { rfis: true } } } }),
    prisma.layer.findMany({ orderBy: { order: "asc" } }),
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: { id: true, name: true, email: true, role: true, company: true, active: true, packages: { select: { id: true, code: true } } },
    }),
  ]);
  return (
    <>
      <PageHeader title="Admin" subtitle="Packages, layer order and users" />
      <AdminPanels packages={packages} layers={layers} users={users} me={user.id} />
    </>
  );
}

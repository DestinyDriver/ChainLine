import { packageScope, } from "@/lib/auth";
import { route } from "@/lib/api";
import { prisma } from "@/lib/db";

export const GET = route(async ({ user }) => {
  const [packages, layers] = await Promise.all([
    prisma.package.findMany({ where: packageScope(user), orderBy: { code: "asc" } }),
    prisma.layer.findMany({ orderBy: { order: "asc" } }),
  ]);
  return { packages, layers };
});

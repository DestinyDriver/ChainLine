import "server-only";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { packageScope } from "./auth";

export const PACKAGE_COOKIE = "cl_pkg";

/** Packages visible to the user plus the one picked in the top-bar switcher. */
export async function getPackages(user) {
  const packages = await prisma.package.findMany({ where: packageScope(user), orderBy: { code: "asc" } });
  const picked = Number((await cookies()).get(PACKAGE_COOKIE)?.value);
  const active = packages.find((p) => p.id === picked) ?? packages[0] ?? null;
  return { packages, active };
}

/** Count of RFIs waiting on this user — drives the bell badge. */
export async function pendingForUser(user) {
  if (user.role === "ENGINEER") {
    return prisma.rfi.count({
      where: {
        packageId: { in: user.packageIds },
        OR: [{ status: "SUBMITTED" }, { status: { in: ["SCHEDULED", "INSPECTED"] }, engineerId: user.id }],
      },
    });
  }
  if (user.role === "CONTRACTOR") {
    return prisma.rfi.count({ where: { contractorId: user.id, status: { in: ["DRAFT", "REJECTED"] }, revisions: { none: {} } } });
  }
  return 0;
}

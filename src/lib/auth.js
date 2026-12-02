import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_COOKIE, verifySession } from "./session";

/** Current user from the session cookie, re-checked against the database. */
export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = await verifySession(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, name: true, email: true, role: true, company: true, active: true, packages: { select: { id: true, code: true } } },
  });
  if (!user || !user.active) return null;
  return { ...user, packageIds: user.packages.map((p) => p.id) };
}

/** For pages: redirect to login when signed out, or to the dashboard on a role mismatch. */
export async function requireUser(roles) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/rfis");
  return user;
}

/** Packages a user may see: PM and admin see all, others only their own. */
export function packageScope(user) {
  return user.role === "PM" || user.role === "ADMIN" ? {} : { id: { in: user.packageIds } };
}

export function canSeePackage(user, packageId) {
  return user.role === "PM" || user.role === "ADMIN" || user.packageIds.includes(packageId);
}

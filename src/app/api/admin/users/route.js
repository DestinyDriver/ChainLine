import bcrypt from "bcryptjs";
import { z } from "zod";
import { ApiError, readJson, route } from "@/lib/api";
import { prisma } from "@/lib/db";

const Body = z.object({
  id: z.number().int().optional(),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["CONTRACTOR", "ENGINEER", "PM", "ADMIN"]),
  company: z.string().trim().max(80).optional(),
  packageIds: z.array(z.number().int()).default([]),
  active: z.boolean().default(true),
  password: z.string().min(8).optional(),
});

// Create or update a user (admin only). Passwords are only set, never returned.
export const POST = route(
  async ({ req, user }) => {
    const b = Body.parse(await readJson(req));
    if (b.id === user.id && (!b.active || b.role !== "ADMIN")) throw new ApiError(400, "You can't remove your own admin access");
    if (!b.id && !b.password) throw new ApiError(400, "Set a password of at least 8 characters for a new user");
    const data = {
      name: b.name,
      email: b.email,
      role: b.role,
      company: b.company || null,
      active: b.active,
      packages: { set: b.packageIds.map((id) => ({ id })) },
      ...(b.password ? { passwordHash: await bcrypt.hash(b.password, 10) } : {}),
    };
    try {
      const saved = b.id
        ? await prisma.user.update({ where: { id: b.id }, data })
        : await prisma.user.create({ data: { ...data, packages: { connect: b.packageIds.map((id) => ({ id })) } } });
      await prisma.auditLog.create({
        data: { entityType: "User", entityId: saved.id, action: b.id ? "edit" : "create", field: "user", newValue: `${b.email} · ${b.role} · ${b.active ? "active" : "inactive"}`, userId: user.id },
      });
      return { id: saved.id };
    } catch (e) {
      if (e.code === "P2002") throw new ApiError(409, `${b.email} is already registered`);
      throw e;
    }
  },
  { roles: ["ADMIN"] }
);

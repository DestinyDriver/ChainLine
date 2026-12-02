import { z } from "zod";
import { ApiError, readJson, route } from "@/lib/api";
import { prisma } from "@/lib/db";

const Body = z.object({ order: z.array(z.number().int()).min(1) });

// Save the layer order, bottom first. The order drives the layer rule.
export const PUT = route(
  async ({ req, user }) => {
    const { order } = Body.parse(await readJson(req));
    const layers = await prisma.layer.findMany({ orderBy: { order: "asc" } });
    if (order.length !== layers.length || !layers.every((l) => order.includes(l.id))) throw new ApiError(400, "Send every layer exactly once");
    await prisma.$transaction(async (tx) => {
      // Shift out of the way first so the unique "order" never clashes mid-update.
      await tx.$executeRaw`UPDATE "Layer" SET "order" = "order" + 1000`;
      for (const [i, id] of order.entries()) await tx.layer.update({ where: { id }, data: { order: i + 1 } });
      await tx.auditLog.create({
        data: {
          entityType: "Layer",
          entityId: 0,
          action: "reorder",
          field: "order",
          oldValue: layers.map((l) => l.code).join(" → "),
          newValue: order.map((id) => layers.find((l) => l.id === id).code).join(" → "),
          userId: user.id,
        },
      });
    });
    return { ok: true };
  },
  { roles: ["ADMIN"] }
);

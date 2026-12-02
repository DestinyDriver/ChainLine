import { z } from "zod";
import { ApiError, readJson, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { parseChainage } from "@/lib/domain/chainage";

const Body = z.object({
  id: z.number().int().optional(),
  code: z.string().trim().regex(/^[A-Z0-9-]{2,16}$/, "use capitals, digits and dashes, e.g. PKG-4"),
  name: z.string().trim().min(2).max(80),
  contractor: z.string().trim().min(2).max(80),
  start: z.string().default("0+000"),
  end: z.string().default("20+000"),
});

// Create or update a package (admin only).
export const POST = route(
  async ({ req, user }) => {
    const b = Body.parse(await readJson(req));
    const startM = parseChainage(b.start);
    const endM = parseChainage(b.end);
    if (startM == null || endM == null || startM >= endM) throw new ApiError(400, "Start and end must be km+m with start before end");
    const data = { code: b.code, name: b.name, contractor: b.contractor, startM, endM };
    try {
      if (b.id) {
        const outside = await prisma.rfi.count({ where: { packageId: b.id, OR: [{ fromM: { lt: startM } }, { toM: { gt: endM } }] } });
        if (outside) throw new ApiError(409, `${outside} RFIs lie outside the new chainage limits`);
        const before = await prisma.package.findUnique({ where: { id: b.id } });
        const pkg = await prisma.package.update({ where: { id: b.id }, data });
        await prisma.auditLog.create({ data: { entityType: "Package", entityId: pkg.id, action: "edit", field: "package", oldValue: JSON.stringify(before), newValue: JSON.stringify(data), userId: user.id } });
        return pkg;
      }
      const pkg = await prisma.package.create({ data });
      await prisma.auditLog.create({ data: { entityType: "Package", entityId: pkg.id, action: "create", newValue: JSON.stringify(data), userId: user.id } });
      return pkg;
    } catch (e) {
      if (e.code === "P2002") throw new ApiError(409, `Package code ${b.code} already exists`);
      throw e;
    }
  },
  { roles: ["ADMIN"] }
);

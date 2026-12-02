import { ApiError, readJson, route } from "@/lib/api";
import { canSeePackage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validateRange } from "@/lib/rfi-service";
import { ValidateRange } from "@/lib/validators";

// Live check used by the "Raise RFI" form before submitting.
export const POST = route(async ({ req, user }) => {
  const body = ValidateRange.parse(await readJson(req));
  if (!canSeePackage(user, body.packageId)) throw new ApiError(403, "You don't hold this package");
  const layer = await prisma.layer.findUnique({ where: { id: body.layerId } });
  if (!layer) throw new ApiError(400, "Unknown layer");
  return validateRange(prisma, { packageId: body.packageId, layer, range: { from: body.from, to: body.to }, ignoreId: body.ignoreId });
});

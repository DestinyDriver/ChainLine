import { readJson, route } from "@/lib/api";
import { createRfi, listRfis } from "@/lib/rfi-service";
import { CreateRfi } from "@/lib/validators";

export const GET = route(async ({ req, user }) => {
  const s = req.nextUrl.searchParams;
  const num = (k) => (s.get(k) ? Number(s.get(k)) : undefined);
  return { rfis: await listRfis(user, { packageId: num("packageId"), layerId: num("layerId"), status: s.get("status") || undefined, q: s.get("q") || undefined }) };
});

export const POST = route(
  async ({ req, user }) => {
    const body = CreateRfi.parse(await readJson(req));
    const rfi = await createRfi(user, { ...body, fromM: body.from, toM: body.to });
    return { id: rfi.id, number: rfi.number, status: rfi.status };
  },
  { roles: ["CONTRACTOR"] }
);

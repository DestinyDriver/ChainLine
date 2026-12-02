import { ApiError, readJson, route } from "@/lib/api";
import { getRfi, updateDraft } from "@/lib/rfi-service";
import { UpdateDraft } from "@/lib/validators";

const idOf = (params) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) throw new ApiError(404, "RFI not found");
  return id;
};

export const GET = route(async ({ user, params }) => getRfi(user, idOf(params)));

export const PATCH = route(
  async ({ req, user, params }) => {
    const body = UpdateDraft.parse(await readJson(req));
    const r = await updateDraft(user, idOf(params), { fromM: body.from, toM: body.to, description: body.description });
    return { id: r.id, version: r.version };
  },
  { roles: ["CONTRACTOR"] }
);

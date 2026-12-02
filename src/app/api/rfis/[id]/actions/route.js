import { ApiError, readJson, route } from "@/lib/api";
import { transitionRfi } from "@/lib/rfi-service";
import { Action } from "@/lib/validators";

export const POST = route(async ({ req, user, params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) throw new ApiError(404, "RFI not found");
  const body = Action.parse(await readJson(req));
  return transitionRfi(user, id, body.action, {
    version: body.version,
    note: body.note,
    scheduledFor: body.scheduledFor,
    approvedFromM: body.approvedFrom,
    approvedToM: body.approvedTo,
  });
});

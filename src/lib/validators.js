import { z } from "zod";
import { parseChainage } from "./domain/chainage";

// Accepts "12+300" or metres; outputs metres.
const chainage = z
  .union([z.string(), z.number()])
  .transform((v, ctx) => {
    const m = parseChainage(v);
    if (m == null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "use km+m format, e.g. 12+300" });
      return z.NEVER;
    }
    return m;
  });

const withRange = (schema) =>
  schema.refine((v) => v.from < v.to, { message: "start chainage must be before end chainage", path: ["to"] });

export const CreateRfi = withRange(
  z.object({
    packageId: z.coerce.number().int().positive(),
    layerId: z.coerce.number().int().positive(),
    from: chainage,
    to: chainage,
    description: z.string().max(2000).optional(),
    submit: z.boolean().optional(),
  })
);

export const ValidateRange = withRange(
  z.object({
    packageId: z.coerce.number().int().positive(),
    layerId: z.coerce.number().int().positive(),
    from: chainage,
    to: chainage,
    ignoreId: z.coerce.number().int().optional(),
  })
);

export const UpdateDraft = z.object({
  from: chainage.optional(),
  to: chainage.optional(),
  description: z.string().max(2000).optional(),
});

export const Action = z.object({
  action: z.enum(["submit", "schedule", "inspect", "approve", "reject", "partial", "resubmit"]),
  version: z.number().int().optional(),
  note: z.string().max(2000).optional(),
  scheduledFor: z.string().optional(),
  approvedFrom: chainage.optional(),
  approvedTo: chainage.optional(),
});

import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * Wrap a route handler: resolves the user, enforces roles, and turns thrown
 * ApiErrors / Zod errors into JSON responses with a clear reason.
 */
export function route(handler, { roles } = {}) {
  return async (req, ctx) => {
    try {
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "Sign in required");
      if (roles && !roles.includes(user.role)) throw new ApiError(403, "Your role cannot do this");
      const params = ctx?.params ? await ctx.params : {};
      const result = await handler({ req, user, params });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json({ error: err.message, ...(err.details ?? {}) }, { status: err.status });
      }
      if (err?.name === "ZodError") {
        const first = err.issues[0];
        return NextResponse.json({ error: `${first.path.join(".") || "input"}: ${first.message}` }, { status: 400 });
      }
      console.error(err);
      return NextResponse.json({ error: "Something went wrong on the server" }, { status: 500 });
    }
  };
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Request body must be JSON");
  }
}

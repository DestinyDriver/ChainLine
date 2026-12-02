// Session token helpers shared by middleware (edge) and server code.
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "cl_session";
const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET || "dev-only-secret-change-me");

export async function signSession(user) {
  return new SignJWT({ id: user.id, name: user.name, role: user.role, company: user.company })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secret());
}

export async function verifySession(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload;
  } catch {
    return null;
  }
}

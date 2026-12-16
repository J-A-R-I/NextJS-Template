import { SignJWT, jwtVerify } from "jose";
import { getSessionSecret } from "./env";
import { ROLE_KEY_PATTERN, type RoleName } from "./roles";

export type SessionPayload = {
  userId: string;
  role: RoleName;
};

export type VerifiedSession = SessionPayload & { issuedAt: number }; // issuedAt = unix-seconden

export const SESSION_COOKIE = "session";
export const SESSION_DAYS = 7;

function getKey() {
  return new TextEncoder().encode(getSessionSecret());
}

export async function signSession(payload: SessionPayload, issuedAt?: number) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(issuedAt)
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getKey());
}

export async function verifySession(token: string | undefined): Promise<VerifiedSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    if (typeof payload.userId !== "string" || typeof payload.role !== "string" || !ROLE_KEY_PATTERN.test(payload.role) || typeof payload.iat !== "number") return null;
    return { userId: payload.userId, role: payload.role, issuedAt: payload.iat };
  } catch (error) {
    // Alleen een ongeldig/verlopen token mag stil "uitgelogd" betekenen; een ontbrekende SESSION_SECRET moet luid falen.
    if (error instanceof Error && error.message.startsWith("SESSION_SECRET")) throw error;
    return null;
  }
}

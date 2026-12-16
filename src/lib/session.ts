import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession, type SessionPayload } from "./jwt";

/**
 * passwordChangedAt: sessies die vóór of in dezelfde seconde als een wachtwoordwijziging zijn aangemaakt, zijn ongeldig
 * (zie dal.ts). Een nieuwe sessie krijgt daarom minstens de eerstvolgende seconde als "uitgegeven op"-tijd.
 */
export async function createSession(payload: SessionPayload, passwordChangedAt?: Date | null) {
  const now = Math.floor(Date.now() / 1000);
  const issuedAt = passwordChangedAt ? Math.max(now, Math.floor(passwordChangedAt.getTime() / 1000) + 1) : now;
  const token = await signSession(payload, issuedAt);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function deleteSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSession() {
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value);
}

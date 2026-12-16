import "server-only";
import { headers } from "next/headers";
import { prisma } from "./prisma";

// Brute-force bescherming op basis van de tabel FailedLogin.
const WINDOW_MS = 15 * 60 * 1000; // 15 minuten
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;
export const LOCKOUT_MINUTES = WINDOW_MS / 60_000;

export async function getClientIp(): Promise<string> {
  const h = await headers();
  // Achter Vercel/Cloudflare wordt x-forwarded-for door de proxy gezet (en niet door de bezoeker).
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || h.get("x-real-ip") || "unknown").slice(0, 64);
}

export async function isLoginBlocked(email: string, ip: string): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    prisma.failedLogin.count({ where: { email, createdAt: { gte: since } } }),
    prisma.failedLogin.count({ where: { ip, createdAt: { gte: since } } }),
  ]);
  return byEmail >= MAX_PER_EMAIL || byIp >= MAX_PER_IP;
}

export async function recordFailedLogin(email: string, ip: string) {
  await prisma.failedLogin.create({ data: { email: email.slice(0, 254), ip } });
  // Oude records opruimen zodat de tabel klein blijft
  await prisma.failedLogin.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
}

export async function clearFailedLogins(email: string) {
  await prisma.failedLogin.deleteMany({ where: { email } });
}

// Registraties: max. 10 per uur per IP
const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const MAX_REGISTRATIONS_PER_IP = 10;

export async function isRegistrationBlocked(ip: string): Promise<boolean> {
  const since = new Date(Date.now() - REGISTER_WINDOW_MS);
  return (await prisma.registerAttempt.count({ where: { ip, createdAt: { gte: since } } })) >= MAX_REGISTRATIONS_PER_IP;
}

export async function recordRegistrationAttempt(ip: string) {
  await prisma.registerAttempt.create({ data: { ip } });
  await prisma.registerAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
}

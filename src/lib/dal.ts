import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { getSession } from "./session";
import { ROLES, type RoleName } from "./roles";

/**
 * Data Access Layer: de ECHTE beveiliging zit hier.
 * (proxy.ts is alleen een snelle eerste controle.)
 * Elke pagina en server action in /backend roept requireAdmin() aan.
 */

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: RoleName;
};

// Haalt de ingelogde gebruiker op uit de database (zo werkt een verwijderde of gedegradeerde gebruiker meteen).
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, passwordChangedAt: true, role: { select: { name: true } } },
  });
  if (!user) return null;

  // Wachtwoord gewijzigd na het aanmaken van deze sessie? Dan is de sessie ingetrokken.
  if (user.passwordChangedAt && session.issuedAt <= Math.floor(user.passwordChangedAt.getTime() / 1000)) return null;

  return { id: user.id, name: user.name, email: user.email, role: user.role.name };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(...allowed: RoleName[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!allowed.includes(user.role)) redirect("/");
  return user;
}

export const requireAdmin = () => requireRole(ROLES.ADMIN);

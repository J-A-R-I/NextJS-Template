"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/session";
import { DEFAULT_ROLE, ROLES } from "@/lib/roles";
import { isRegistrationEnabled } from "@/lib/env";
import { firstError, loginSchema, normalizeEmail, registerSchema } from "@/lib/validation";
import {
  LOCKOUT_MINUTES,
  clearFailedLogins,
  getClientIp,
  isLoginBlocked,
  isRegistrationBlocked,
  recordFailedLogin,
  recordRegistrationAttempt,
} from "@/lib/rate-limit";

export type RegisterState = { error?: string; values?: { name: string; email: string } } | undefined;
export type LoginState = { error?: string; email?: string } | undefined;

// Geldige bcrypt-hash zodat inloggen even lang duurt als de gebruiker niet bestaat (tegen user-enumeration)
const DUMMY_HASH = "$2b$12$QPhIb8emWW2rgB/6X/et9.mILJC738x..GKf/jP7a3gFCd6lO/CIy";

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = normalizeEmail(formData.get("email"));
  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: "Vul e-mail en wachtwoord in.", email };

  const ip = await getClientIp();
  if (await isLoginBlocked(email, ip)) {
    return { error: `Te veel mislukte pogingen. Probeer het over ${LOCKOUT_MINUTES} minuten opnieuw.`, email };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, passwordChangedAt: true, role: { select: { name: true } } },
  });
  const valid = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !valid) {
    await recordFailedLogin(email, ip);
    return { error: "Ongeldige inloggegevens.", email };
  }

  await clearFailedLogins(email);
  await createSession({ userId: user.id, role: user.role.name }, user.passwordChangedAt);
  redirect(user.role.name === ROLES.ADMIN ? "/backend" : "/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

export async function register(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  if (!isRegistrationEnabled()) return { error: "Registreren is momenteel niet mogelijk." };

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: normalizeEmail(formData.get("email")),
  };

  // Honeypot: een verborgen veld dat mensen nooit invullen, bots wel.
  if (String(formData.get("contact_me_by_fax_only") ?? "") !== "") {
    return { error: "Registreren is mislukt. Probeer het opnieuw.", values };
  }

  const parsed = registerSchema.safeParse({
    ...values,
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) return { error: firstError(parsed.error), values };

  const ip = await getClientIp();
  if (await isRegistrationBlocked(ip)) {
    return { error: "Te veel registraties vanaf dit netwerk. Probeer het later opnieuw.", values };
  }

  // De rol komt NOOIT uit het formulier: nieuwe accounts zijn altijd gewone gebruikers.
  const role = await prisma.role.findUnique({ where: { name: DEFAULT_ROLE } });
  if (!role) {
    console.error(`Registratie mislukt: rol ${DEFAULT_ROLE} bestaat niet. Draai "npm run db:seed".`);
    return { error: "Registreren is momenteel niet beschikbaar.", values };
  }

  await recordRegistrationAttempt(ip);

  let userId: string;
  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
        roleId: role.id,
      },
      select: { id: true },
    });
    userId = user.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Dit e-mailadres is al geregistreerd. Log in of kies een ander adres.", values };
    }
    throw error;
  }

  await createSession({ userId, role: role.name });
  redirect("/");
}

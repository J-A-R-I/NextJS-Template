"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser, type CurrentUser } from "@/lib/dal";
import { createSession } from "@/lib/session";
import { LOCKOUT_MINUTES, getClientIp, isLoginBlocked, recordFailedLogin } from "@/lib/rate-limit";
import { changePasswordSchema, firstError, normalizeEmail, updateProfileSchema } from "@/lib/validation";

export type ProfileState =
  | { error?: string; success?: string; values?: { name: string; email: string } }
  | undefined;
export type PasswordState = { error?: string; success?: string } | undefined;

// Controleert het huidige wachtwoord, met dezelfde brute-force bescherming als de loginpagina.
async function checkCurrentPassword(user: CurrentUser, password: string): Promise<string | null> {
  const ip = await getClientIp();
  if (await isLoginBlocked(user.email, ip)) {
    return `Te veel mislukte pogingen. Probeer het over ${LOCKOUT_MINUTES} minuten opnieuw.`;
  }
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  const valid = row ? await bcrypt.compare(password, row.passwordHash) : false;
  if (!valid) {
    await recordFailedLogin(user.email, ip);
    return "Het huidige wachtwoord is onjuist.";
  }
  return null;
}

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireUser();

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: normalizeEmail(formData.get("email")),
  };
  const parsed = updateProfileSchema.safeParse({
    ...values,
    currentPassword: String(formData.get("currentPassword") ?? ""),
  });
  if (!parsed.success) return { error: firstError(parsed.error), values };

  const { name, email, currentPassword } = parsed.data;

  // Een e-mailadres wijzigen is gevoelig (inloggen + account terugvinden): huidig wachtwoord vereist
  if (email !== user.email) {
    if (!currentPassword) return { error: "Vul je huidige wachtwoord in om je e-mailadres te wijzigen.", values };
    const problem = await checkCurrentPassword(user, currentPassword);
    if (problem) return { error: problem, values };
  }

  try {
    await prisma.user.update({ where: { id: user.id }, data: { name, email } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Dit e-mailadres is al in gebruik.", values };
    }
    throw error;
  }

  revalidatePath("/", "layout");
  return { success: "Profiel bijgewerkt.", values: { name, email } };
}

export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await requireUser();

  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const { currentPassword, newPassword } = parsed.data;
  if (newPassword === currentPassword) return { error: "Kies een nieuw wachtwoord dat verschilt van het huidige." };

  const problem = await checkCurrentPassword(user, currentPassword);
  if (problem) return { error: problem };

  const changedAt = new Date();
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 12), passwordChangedAt: changedAt },
  });

  // Alle oude sessies (andere apparaten) zijn nu ongeldig; dit apparaat krijgt meteen een nieuwe.
  await createSession({ userId: user.id, role: user.role }, changedAt);

  return { success: "Wachtwoord gewijzigd. Je bent op alle andere apparaten uitgelogd." };
}

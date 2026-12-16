"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { DEFAULT_ROLE } from "@/lib/roles";
import { createUserSchema, firstError, normalizeEmail, updateUserSchema } from "@/lib/validation";

export type UserFormState =
  | { error?: string; success?: string; values?: { name: string; email: string; role: string } }
  | undefined;

export async function createUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  await requireAdmin(); // server actions zijn publieke endpoints: ALTIJD controleren

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: normalizeEmail(formData.get("email")),
    role: String(formData.get("role") ?? DEFAULT_ROLE),
  };

  const parsed = createUserSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) return { error: firstError(parsed.error), values };

  const { name, email, password, role } = parsed.data;

  const roleRow = await prisma.role.findUnique({ where: { name: role } });
  if (!roleRow) return { error: `Rol ${role} bestaat niet in de database. Draai "npm run db:seed".`, values };

  try {
    await prisma.user.create({
      data: { name, email, roleId: roleRow.id, passwordHash: await bcrypt.hash(password, 12) },
    });
  } catch (error) {
    // Twee gelijktijdige aanvragen met hetzelfde e-mailadres: de database-constraint wint.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Dit e-mailadres bestaat al.", values };
    }
    throw error;
  }

  revalidatePath("/backend/users");
  revalidatePath("/backend");
  return { success: `Gebruiker ${email} aangemaakt.` };
}

export async function deleteUser(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id || id === admin.id) return; // je kan jezelf niet verwijderen (dus er blijft altijd minstens 1 admin)

  // deleteMany: geen fout als de gebruiker al weg is (bv. dubbelklik)
  await prisma.user.deleteMany({ where: { id } });
  revalidatePath("/backend/users");
  revalidatePath("/backend");
}

export async function updateUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const admin = await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: { select: { name: true } } },
  });
  if (!target) return { error: "Deze gebruiker bestaat niet meer." };

  // Je eigen rol en wachtwoord pas je hier niet aan: zo sluit je jezelf nooit buiten.
  // (Eigen wachtwoord: Instellingen > Wachtwoord.)
  const isSelf = target.id === admin.id;

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: normalizeEmail(formData.get("email")),
    role: isSelf ? target.role.name : String(formData.get("role") ?? ""),
  };
  const password = isSelf ? "" : String(formData.get("password") ?? "");

  const parsed = updateUserSchema.safeParse({ ...values, password });
  if (!parsed.success) return { error: firstError(parsed.error), values };

  const roleRow = await prisma.role.findUnique({ where: { name: parsed.data.role } });
  if (!roleRow) return { error: "Deze rol bestaat niet.", values };

  try {
    await prisma.user.update({
      where: { id },
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        roleId: roleRow.id,
        // Nieuw wachtwoord = oude sessies van deze gebruiker zijn ongeldig
        ...(parsed.data.password
          ? { passwordHash: await bcrypt.hash(parsed.data.password, 12), passwordChangedAt: new Date() }
          : {}),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Dit e-mailadres bestaat al.", values };
    }
    throw error;
  }

  revalidatePath("/backend/users");
  revalidatePath("/backend");
  redirect("/backend/users?saved=1"); // terug naar de lijst
}

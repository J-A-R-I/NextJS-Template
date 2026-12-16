"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { createRoleSchema, firstError, normalizeRoleKey, updateRoleSchema } from "@/lib/validation";

export type RoleFormState =
  | { error?: string; success?: string; values?: { name?: string; label: string; description: string } }
  | undefined;

function refresh() {
  revalidatePath("/backend/roles");
  revalidatePath("/backend/users");
}

export async function createRole(_prev: RoleFormState, formData: FormData): Promise<RoleFormState> {
  await requireAdmin();

  const values = {
    name: normalizeRoleKey(formData.get("name")),
    label: String(formData.get("label") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
  };
  const parsed = createRoleSchema.safeParse(values);
  if (!parsed.success) return { error: firstError(parsed.error), values };

  try {
    await prisma.role.create({
      data: {
        name: parsed.data.name,
        label: parsed.data.label,
        description: parsed.data.description || null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Deze sleutel bestaat al.", values };
    }
    throw error;
  }

  refresh();
  return { success: `Rol ${parsed.data.name} aangemaakt.` };
}

export async function updateRole(_prev: RoleFormState, formData: FormData): Promise<RoleFormState> {
  await requireAdmin();

  const id = Number(formData.get("id"));
  const values = {
    label: String(formData.get("label") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
  };
  const parsed = updateRoleSchema.safeParse(values);
  if (!parsed.success) return { error: firstError(parsed.error), values };

  if (!Number.isInteger(id)) return { error: "Rol niet gevonden.", values };
  const result = await prisma.role.updateMany({
    where: { id },
    data: { label: parsed.data.label, description: parsed.data.description || null },
  });
  if (result.count === 0) return { error: "Deze rol bestaat niet meer.", values };

  refresh();
  redirect("/backend/roles?saved=1"); // terug naar de lijst
}

export async function deleteRole(formData: FormData) {
  await requireAdmin();

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;

  const role = await prisma.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
  // Systeemrollen en rollen met gebruikers kunnen nooit weg (de database dwingt dat ook af via onDelete: Restrict)
  if (!role || role.isSystem || role._count.users > 0) return;

  try {
    await prisma.role.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2003" || error.code === "P2025")) return;
    throw error;
  }
  refresh();
}

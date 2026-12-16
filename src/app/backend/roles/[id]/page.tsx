import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { BackButton } from "@/components/BackButton";
import { EditRoleForm } from "./EditRoleForm";

export const metadata = { title: "Edit role" };

export default async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;

  const roleId = Number(id);
  if (!Number.isInteger(roleId)) notFound();

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { _count: { select: { users: true } } },
  });
  if (!role) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <BackButton fallbackHref="/backend/roles">Terug</BackButton>
      <h1 className="text-3xl font-bold">Edit role</h1>
      <EditRoleForm
        role={{
          id: role.id,
          name: role.name,
          label: role.label ?? role.name,
          description: role.description ?? "",
          isSystem: role.isSystem,
          users: role._count.users,
        }}
      />
    </div>
  );
}

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { BackButton } from "@/components/BackButton";
import { EditUserForm } from "./EditUserForm";

export const metadata = { title: "Edit user" };

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;

  const [user, roles] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: { select: { name: true } } },
    }),
    prisma.role.findMany({ orderBy: { id: "asc" }, select: { name: true, label: true } }),
  ]);
  if (!user) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <BackButton fallbackHref="/backend/users">Terug</BackButton>
      <h1 className="text-3xl font-bold">Edit user</h1>
      <EditUserForm
        user={{ id: user.id, name: user.name, email: user.email, role: user.role.name }}
        roles={roles.map((r) => ({ name: r.name, label: r.label ?? r.name }))}
        isSelf={user.id === admin.id}
      />
    </div>
  );
}

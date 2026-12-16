import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { deleteRole } from "@/actions/roles";
import { CreateRoleForm } from "./CreateRoleForm";

export const metadata = { title: "Roles" };

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { saved } = await searchParams;

  const roles = await prisma.role.findMany({
    orderBy: { id: "asc" },
    include: { _count: { select: { users: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Roles</h1>
        <p className="mt-1 text-base-content/60">
          Alleen de rol <span className="font-mono">ADMIN</span> heeft toegang tot de backend. Andere rollen krijgen
          rechten via <span className="font-mono">requireRole(&quot;SLEUTEL&quot;)</span> in je code.
        </p>
      </div>

      {saved === "1" && (
        <div role="status" className="alert alert-success alert-soft">
          Opgeslagen.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 card bg-base-100 shadow overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Users</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => {
                const locked = r.isSystem || r._count.users > 0;
                return (
                  <tr key={r.id}>
                    <td>
                      <div className="font-medium">{r.label ?? r.name}</div>
                      <div className="mt-1 flex gap-1">
                        <span className="badge badge-ghost badge-sm font-mono">{r.name}</span>
                        {r.isSystem && <span className="badge badge-outline badge-sm">systeem</span>}
                      </div>
                    </td>
                    <td className="max-w-xs text-sm text-base-content/70">{r.description ?? "—"}</td>
                    <td>{r._count.users}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Link href={`/backend/roles/${r.id}`} className="btn btn-ghost btn-xs">
                          <Pencil size={14} /> Edit
                        </Link>
                        <form action={deleteRole}>
                          <input type="hidden" name="id" value={r.id} />
                          <button
                            disabled={locked}
                            title={
                              r.isSystem
                                ? "Systeemrollen kunnen niet verwijderd worden"
                                : r._count.users > 0
                                  ? "Deze rol heeft nog gebruikers"
                                  : "Verwijder rol"
                            }
                            className="btn btn-error btn-xs btn-outline"
                          >
                            <Trash2 size={14} /> Verwijder
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <CreateRoleForm />
      </div>
    </div>
  );
}

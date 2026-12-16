import Link from "next/link";
import { Pencil, Shield, Trash2, User, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { deleteUser } from "@/actions/users";
import { StatCard } from "@/components/StatCard";
import { CreateUserForm } from "./CreateUserForm";

export const metadata = { title: "Users" };

const PAGE_SIZE = 20;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ page?: string; saved?: string }> }) {
  const admin = await requireAdmin();
  const params = await searchParams;

  // Tellingen komen uit de rollentabel zelf (genormaliseerd), niet uit losse queries per rol
  const roles = await prisma.role.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { users: true } } } });
  const countFor = (name: string) => roles.find((r) => r.name === name)?._count.users ?? 0;
  const total = roles.reduce((sum, r) => sum + r._count.users, 0);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const requested = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), totalPages) : 1;

  const users = await prisma.user.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { id: true, name: true, email: true, role: { select: { name: true, label: true } } },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Users</h1>

      {params.saved === "1" && (
        <div role="status" className="alert alert-success alert-soft">
          Opgeslagen.
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="Total users" value={total} Icon={Users} iconClassName="text-primary" />
        <StatCard title="Admins" value={countFor("ADMIN")} Icon={Shield} iconClassName="text-secondary" />
        <StatCard title="Users" value={countFor("USER")} Icon={User} iconClassName="text-accent" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-3">
          <div className="card bg-base-100 shadow overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>E-mail</th>
                  <th>Role</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <span className={`badge ${u.role.name === "ADMIN" ? "badge-primary" : "badge-ghost"}`}>
                        {u.role.label ?? u.role.name}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Link href={`/backend/users/${u.id}`} className="btn btn-ghost btn-xs">
                          <Pencil size={14} /> Edit
                        </Link>
                        {u.id !== admin.id && (
                          <form action={deleteUser}>
                            <input type="hidden" name="id" value={u.id} />
                            <button className="btn btn-error btn-xs btn-outline">
                              <Trash2 size={14} /> Verwijder
                            </button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav aria-label="Paginering" className="flex items-center justify-between">
              <span className="text-sm text-base-content/60">
                Pagina {page} van {totalPages}
              </span>
              <div className="join">
                {page > 1 ? (
                  <Link href={`/backend/users?page=${page - 1}`} className="btn btn-sm join-item">
                    « Vorige
                  </Link>
                ) : (
                  <span className="btn btn-sm btn-disabled join-item">« Vorige</span>
                )}
                {page < totalPages ? (
                  <Link href={`/backend/users?page=${page + 1}`} className="btn btn-sm join-item">
                    Volgende »
                  </Link>
                ) : (
                  <span className="btn btn-sm btn-disabled join-item">Volgende »</span>
                )}
              </div>
            </nav>
          )}
        </div>

        <CreateUserForm roles={roles.map((r) => ({ name: r.name, label: r.label ?? r.name }))} />
      </div>
    </div>
  );
}

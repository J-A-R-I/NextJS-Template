import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { StatCard } from "@/components/StatCard";

export const metadata = { title: "Dashboard" };

export default async function BackendDashboard() {
  const admin = await requireAdmin(); // elke pagina controleert zelf ook (layouts worden niet altijd opnieuw uitgevoerd)

  const total = await prisma.user.count();

  return (
    <div className="space-y-6">
      {/* Titel */}
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="mt-1 text-base-content/60">
          Welkom terug, {admin.name}. Hier is een overzicht van je applicatie.
        </p>
      </div>

      {/* Stat cards: elk een eigen kaart met ruimte ertussen */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="Total users" value={total} Icon={Users} />
      </div>
    </div>
  );
}

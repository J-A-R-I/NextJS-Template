import type { Metadata } from "next";
import { Palette, ShieldCheck, User } from "lucide-react";
import { requireUser } from "@/lib/dal";
import { BackButton } from "@/components/BackButton";
import { SidebarLink } from "@/components/SidebarLink";

export const metadata: Metadata = {
  title: { default: "Instellingen", template: "%s | Instellingen" },
  robots: { index: false },
};

// Instellingen voor ELKE ingelogde gebruiker (admin en user), net als bij Laravel.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <div className="mx-auto max-w-5xl p-6">
      <BackButton>Terug</BackButton>

      <div className="mb-6 mt-2">
        <h1 className="text-3xl font-bold">Instellingen</h1>
        <p className="mt-1 text-base-content/60">Beheer je profiel, wachtwoord en uiterlijk.</p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        <ul className="menu menu-horizontal h-fit gap-1 rounded-box bg-base-100 p-2 shadow-sm lg:menu-vertical lg:w-56">
          <li>
            <SidebarLink href="/settings/profile" replace icon={<User size={18} />}>
              Profiel
            </SidebarLink>
          </li>
          <li>
            <SidebarLink href="/settings/password" replace icon={<ShieldCheck size={18} />}>
              Wachtwoord
            </SidebarLink>
          </li>
          <li>
            <SidebarLink href="/settings/appearance" replace icon={<Palette size={18} />}>
              Uiterlijk
            </SidebarLink>
          </li>
        </ul>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

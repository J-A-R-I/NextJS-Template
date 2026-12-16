import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound, LayoutDashboard, Menu, Settings, Users } from "lucide-react";
import { requireAdmin } from "@/lib/dal";
import { APP_NAME } from "@/lib/config";
import { LogoutButton } from "@/components/LogoutButton";
import { SidebarLink } from "@/components/SidebarLink";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: { default: "Backend", template: "%s | Backend" },
  robots: { index: false, follow: false },
};

// BACKEND LAYOUT: alles onder /backend/** valt hierin.
// requireAdmin() stuurt niet-ingelogde gebruikers naar /login en gewone users naar /.
export default async function BackendLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <div className="drawer lg:drawer-open">
      <input id="backend-drawer" type="checkbox" className="drawer-toggle" />

      {/* Content: geen navbar meer, alleen een menuknop op mobiel */}
      <div className="drawer-content">
        <label
          htmlFor="backend-drawer"
          aria-label="Open menu"
          className="btn btn-square btn-ghost m-2 lg:hidden"
        >
          <Menu size={22} />
        </label>
        <main className="p-6 pt-2 lg:pt-6">{children}</main>
      </div>

      {/* Sidebar: logo, menu, gebruiker, thema en uitloggen */}
      <div className="drawer-side z-40">
        <label
          htmlFor="backend-drawer"
          aria-label="Sluit menu"
          className="drawer-overlay"
        />
        <aside className="flex min-h-full w-64 flex-col bg-base-100 p-4">
          <Link href="/backend" className="mb-4 px-2 text-xl font-bold">
            {APP_NAME}
          </Link>

          <ul className="menu w-full flex-1 gap-1 p-0">
            <li className="menu-title">Beheer</li>
            <li>
              <SidebarLink
                href="/backend"
                exact
                icon={<LayoutDashboard size={18} />}
              >
                Dashboard
              </SidebarLink>
            </li>
            <li>
              <SidebarLink href="/backend/users" icon={<Users size={18} />}>
                Gebruikers
              </SidebarLink>
            </li>
            <li>
              <SidebarLink href="/backend/roles" icon={<KeyRound size={18} />}>
                Roles
              </SidebarLink>
            </li>
            <li className="menu-title mt-2">Account</li>
            <li>
              <SidebarLink href="/settings" icon={<Settings size={18} />}>
                Instellingen
              </SidebarLink>
            </li>
          </ul>

          <SidebarLink href="/" variant="back" icon={<ArrowLeft size={18} />}>
            Naar de site
          </SidebarLink>

          <div className="mt-4 border-t border-base-300 pt-4">
            <div className="mb-3 flex items-center gap-3 px-2">
              <div className="avatar avatar-placeholder">
                <div className="w-10 rounded-full bg-neutral text-neutral-content">
                  <span>{admin.name.charAt(0).toUpperCase()}</span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{admin.name}</p>
                <p className="truncate text-xs opacity-60">{admin.email}</p>
              </div>
              <ThemeToggle />
            </div>
            <LogoutButton className="btn btn-outline btn-sm w-full hover:border-error hover:bg-error hover:text-error-content" />
          </div>
        </aside>
      </div>
    </div>
  );
}

import Link from "next/link";
import { LayoutDashboard, LogIn, UserPlus } from "lucide-react";
import { getCurrentUser } from "@/lib/dal";
import { APP_NAME } from "@/lib/config";
import { isRegistrationEnabled } from "@/lib/env";
import { ThemeToggle } from "./ThemeToggle";
import { LogoutButton } from "./LogoutButton";
import { UserMenu } from "./UserMenu";

export async function Navbar() {
  const user = await getCurrentUser();

  return (
    <div className="navbar bg-base-100 shadow-sm px-4">
      <div className="flex-1">
        <Link href="/" className="btn btn-ghost text-xl">
          {APP_NAME}
        </Link>
      </div>
      <div className="flex flex-none items-center gap-3">
        <ThemeToggle />
        {user?.role === "ADMIN" && (
          <Link href="/backend" className="btn btn-primary btn-sm">
            <LayoutDashboard size={16} />
            Backend
          </Link>
        )}
        {user ? (
          <UserMenu name={user.name} email={user.email}>
            <LogoutButton className="btn btn-ghost btn-sm w-full justify-start hover:bg-error/10 hover:text-error" />
          </UserMenu>
        ) : (
          <>
            <Link href="/login" className="btn btn-outline btn-sm">
              <LogIn size={16} />
              Inloggen
            </Link>
            {isRegistrationEnabled() && (
              <Link href="/register" className="btn btn-primary btn-sm">
                <UserPlus size={16} />
                Registreren
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}

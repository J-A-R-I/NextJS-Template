import { LogOut } from "lucide-react";
import { logout } from "@/actions/auth";

// Standaard: ghost-knop met rode hover. Geef een eigen className mee voor andere plekken (de rode hover blijft).
export function LogoutButton({
  className = "btn btn-ghost btn-sm hover:bg-error/10 hover:text-error",
}: {
  className?: string;
}) {
  return (
    <form action={logout}>
      <button type="submit" className={className}>
        <LogOut size={16} />
        Uitloggen
      </button>
    </form>
  );
}

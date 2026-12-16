"use client";

import Link from "next/link";
import { ChevronDown, Settings } from "lucide-react";
import type { ReactNode } from "react";

// Accountmenu in de navbar. De uitlogknop komt als children binnen (server action blijft server-side).
export function UserMenu({ name, email, children }: { name: string; email: string; children: ReactNode }) {
  // daisyUI-dropdown opent op focus: na een klik in het menu halen we de focus weg zodat het sluit
  const close = () => (document.activeElement as HTMLElement | null)?.blur();

  return (
    <div className="dropdown dropdown-end">
      <div tabIndex={0} role="button" aria-label="Accountmenu" className="btn btn-ghost gap-2 px-2">
        <div className="avatar avatar-placeholder">
          <div className="w-8 rounded-full bg-neutral text-neutral-content">
            <span className="text-sm">{name.charAt(0).toUpperCase()}</span>
          </div>
        </div>
        <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">{name}</span>
        <ChevronDown size={16} className="opacity-60" />
      </div>

      <div
        tabIndex={0}
        onClick={close}
        className="dropdown-content z-50 mt-2 w-64 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg"
      >
        <div className="px-3 py-2">
          <p className="truncate font-medium">{name}</p>
          <p className="truncate text-xs opacity-60">{email}</p>
        </div>
        <ul className="menu w-full p-0">
          <li>
            <Link href="/settings">
              <Settings size={16} /> Instellingen
            </Link>
          </li>
        </ul>
        <div className="mt-1 border-t border-base-300 pt-2">{children}</div>
      </div>
    </div>
  );
}

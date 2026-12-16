"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type SidebarLinkProps = {
  href: string;
  icon: ReactNode;
  children: ReactNode;
  /** true = alleen actief bij exact dezelfde URL (voor /backend zelf) */
  exact?: boolean;
  /** true = vervangt de huidige history-entry (handig voor tabs, zodat "terug" niet door alle tabs stapt) */
  replace?: boolean;
  /** "back" = secundaire stijl voor de knop "Naar de site" (wordt nooit "actief") */
  variant?: "default" | "back";
};

export function SidebarLink({ href, icon, children, exact = false, replace = false, variant = "default" }: SidebarLinkProps) {
  const pathname = usePathname();

  const isActive =
    variant === "default" && (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const base = "group flex items-center gap-3 transition-all duration-200";

  const style =
    variant === "back"
      ? "rounded-lg border border-base-300 bg-base-200/60 px-4 py-2 text-sm hover:border-secondary/40 hover:bg-secondary/10 hover:text-secondary"
      : isActive
        ? "menu-active font-semibold shadow-sm"
        : "hover:bg-base-200 hover:translate-x-1";

  return (
    <Link href={href} replace={replace} aria-current={isActive ? "page" : undefined} className={`${base} ${style}`}>
      <span
        className={`transition-transform duration-200 ${
          variant === "back" ? "group-hover:-translate-x-1" : "group-hover:scale-110"
        }`}
      >
        {icon}
      </span>
      {children}
    </Link>
  );
}

"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Gaat terug naar de pagina waar je vandaan kwam (backend, home, ...).
 * Is er geen vorige pagina (bv. direct geopend), dan gaat hij naar fallbackHref.
 */
export function BackButton({
  fallbackHref = "/",
  children = "Terug",
}: {
  fallbackHref?: string;
  children?: ReactNode;
}) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push(fallbackHref);
  }

  return (
    <button type="button" onClick={goBack} className="btn btn-ghost btn-sm group -ml-2 gap-2">
      <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-1" />
      {children}
    </button>
  );
}

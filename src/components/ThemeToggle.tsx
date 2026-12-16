"use client";

import { Moon, Sun } from "lucide-react";
import { applyThemePreference } from "@/lib/theme";

/**
 * Light/dark knop. Zet data-theme op <html> en bewaart de keuze in een cookie
 * ("theme"), zodat de server bij ELKE pagina (frontend, login, backend) meteen
 * het juiste thema rendert. Het icoon wisselt via CSS, dus er is geen state nodig.
 */
export function ThemeToggle({ className = "btn btn-ghost btn-circle btn-sm" }: { className?: string }) {
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyThemePreference(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={className}
      aria-label="Wissel tussen licht en donker thema"
      title="Thema wisselen"
    >
      {/* Donker thema actief → zon tonen (klik = licht). Licht thema actief → maan tonen (klik = donker). */}
      <Sun size={18} className="hidden [[data-theme=dark]_&]:block" />
      <Moon size={18} className="[[data-theme=dark]_&]:hidden" />
    </button>
  );
}

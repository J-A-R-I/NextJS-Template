"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  applyThemePreference,
  readThemePreference,
  subscribeThemeChange,
  type ThemePreference,
} from "@/lib/theme";

const options: { value: ThemePreference; label: string; description: string; Icon: LucideIcon }[] = [
  { value: "light", label: "Licht", description: "Altijd licht", Icon: Sun },
  { value: "dark", label: "Donker", description: "Altijd donker", Icon: Moon },
  { value: "system", label: "Systeem", description: "Volgt je apparaat", Icon: Monitor },
];

export function ThemeSelect({ initial }: { initial: ThemePreference }) {
  // Leest de cookie en luistert naar wijzigingen (ook van de knop in de navbar). Server gebruikt "initial".
  const current = useSyncExternalStore(subscribeThemeChange, readThemePreference, () => initial);

  return (
    <div role="radiogroup" aria-label="Thema" className="grid gap-3 sm:grid-cols-3">
      {options.map(({ value, label, description, Icon }) => {
        const selected = current === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => applyThemePreference(value)}
            className={`flex flex-col items-start gap-2 rounded-box border-2 p-4 text-left transition ${
              selected ? "border-primary bg-primary/10" : "border-base-300 hover:border-primary/40 hover:bg-base-200"
            }`}
          >
            <Icon size={22} className={selected ? "text-primary" : ""} />
            <span className="font-medium">{label}</span>
            <span className="text-xs text-base-content/60">{description}</span>
          </button>
        );
      })}
    </div>
  );
}

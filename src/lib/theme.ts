// Client-helpers voor het thema. De keuze staat in de cookie "theme" (light | dark).
// Geen cookie = "system" (volgt het apparaat). De server leest dezelfde cookie in layout.tsx.
export type ThemePreference = "light" | "dark" | "system";

export function readThemePreference(): ThemePreference {
  const match = document.cookie.match(/(?:^|; )theme=(light|dark)/);
  return match ? (match[1] as ThemePreference) : "system";
}

export function applyThemePreference(pref: ThemePreference) {
  const root = document.documentElement;
  if (pref === "system") {
    document.cookie = "theme=; path=/; max-age=0; SameSite=Lax";
    root.dataset.theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } else {
    document.cookie = `theme=${pref}; path=/; max-age=31536000; SameSite=Lax`;
    root.dataset.theme = pref;
  }
  window.dispatchEvent(new Event("themechange")); // zodat andere knoppen op de pagina meebewegen
}

export function subscribeThemeChange(callback: () => void) {
  window.addEventListener("themechange", callback);
  return () => window.removeEventListener("themechange", callback);
}

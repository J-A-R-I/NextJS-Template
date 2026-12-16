// Rollen hebben een vaste SLEUTEL (name, bv. "ADMIN") en een aanpasbare weergavenaam (label).
// De code vergelijkt altijd op de sleutel; het label is alleen voor de UI.
export const ROLES = { ADMIN: "ADMIN", USER: "USER" } as const;
export type RoleName = string;

export const DEFAULT_ROLE = ROLES.USER;

// 2-30 tekens: hoofdletters, cijfers en _ (begint met een letter)
export const ROLE_KEY_PATTERN = /^[A-Z][A-Z0-9_]{1,29}$/;

// Systeemrollen: worden door de seed aangemaakt en kunnen niet verwijderd worden.
export const SYSTEM_ROLES = [
  { name: ROLES.ADMIN, label: "Administrator", description: "Volledige toegang tot de backend" },
  { name: ROLES.USER, label: "Gebruiker", description: "Gewone gebruiker zonder toegang tot de backend" },
] as const;

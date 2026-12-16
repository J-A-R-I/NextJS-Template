import { z } from "zod";
import { ROLE_KEY_PATTERN } from "./roles";

// bcrypt gebruikt maximaal 72 bytes van een wachtwoord; langer zou stil worden afgekapt.
export const MAX_PASSWORD_BYTES = 72;

export function normalizeRoleKey(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
}

export function normalizeEmail(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim().toLowerCase();
}

// Bij het inloggen bewust soepel: bestaande accounts moeten altijd kunnen inloggen.
export const loginSchema = z.object({
  email: z.string().min(1).max(254),
  password: z.string().min(1).max(1024),
});

const nameRule = z.string().trim().min(1, "Naam is verplicht.").max(100, "Naam is te lang (max. 100 tekens).");
const emailRule = z.email({ error: "Geen geldig e-mailadres." }).max(254, "E-mailadres is te lang.");
const newPasswordRule = z
  .string()
  .min(8, "Wachtwoord moet minstens 8 tekens hebben.")
  .refine((p) => new TextEncoder().encode(p).length <= MAX_PASSWORD_BYTES, "Wachtwoord is te lang (max. 72 bytes).");

export const createUserSchema = z.object({
  name: nameRule,
  email: emailRule,
  password: newPasswordRule,
  role: z.string().regex(ROLE_KEY_PATTERN, "Ongeldige rol."),
});

export const updateUserSchema = z.object({
  name: nameRule,
  email: emailRule,
  role: z.string().regex(ROLE_KEY_PATTERN, "Ongeldige rol."),
  // leeg = wachtwoord niet wijzigen
  password: z.union([z.literal(""), newPasswordRule]),
});

export const createRoleSchema = z.object({
  name: z
    .string()
    .regex(ROLE_KEY_PATTERN, "Sleutel: 2-30 tekens, hoofdletters, cijfers of _ (beginnen met een letter)."),
  label: z.string().trim().min(1, "Weergavenaam is verplicht.").max(50, "Weergavenaam is te lang (max. 50 tekens)."),
  description: z.string().trim().max(200, "Beschrijving is te lang (max. 200 tekens)."),
});

export const updateRoleSchema = createRoleSchema.omit({ name: true });

export const registerSchema = z
  .object({
    name: nameRule,
    email: emailRule,
    password: newPasswordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "De wachtwoorden komen niet overeen.",
    path: ["confirmPassword"],
  });

export const updateProfileSchema = z.object({
  name: nameRule,
  email: emailRule,
  currentPassword: z.string().max(1024),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vul je huidige wachtwoord in.").max(1024),
    newPassword: newPasswordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "De nieuwe wachtwoorden komen niet overeen.",
    path: ["confirmPassword"],
  });

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Ongeldige invoer.";
}

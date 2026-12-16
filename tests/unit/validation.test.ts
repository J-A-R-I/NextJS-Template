import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  createRoleSchema,
  createUserSchema,
  normalizeEmail,
  normalizeRoleKey,
  registerSchema,
} from "@/lib/validation";

const valid = { name: "Jan", email: "jan@example.com", password: "Sterk-wachtwoord-1", role: "USER" };

describe("normalizeEmail / normalizeRoleKey", () => {
  it("trimt en zet e-mail op lowercase", () => expect(normalizeEmail("  Jan@Example.COM ")).toBe("jan@example.com"));
  it("maakt van een rolnaam een sleutel", () => expect(normalizeRoleKey(" super mod-x ")).toBe("SUPER_MOD_X"));
});

describe("createUserSchema", () => {
  it("accepteert geldige invoer", () => expect(createUserSchema.safeParse(valid).success).toBe(true));
  it("weigert een ongeldig e-mailadres", () => expect(createUserSchema.safeParse({ ...valid, email: "geen-email" }).success).toBe(false));
  it("weigert een te kort wachtwoord", () => expect(createUserSchema.safeParse({ ...valid, password: "kort" }).success).toBe(false));
  it("weigert een wachtwoord van meer dan 72 bytes (bcrypt-limiet)", () => {
    expect(createUserSchema.safeParse({ ...valid, password: "a".repeat(73) }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...valid, password: "a".repeat(72) }).success).toBe(true);
  });
  it("telt bytes, niet tekens (emoji = 4 bytes)", () => {
    expect(createUserSchema.safeParse({ ...valid, password: "😀".repeat(19) }).success).toBe(false); // 76 bytes
  });
  it("weigert een lege naam en een te lange naam", () => {
    expect(createUserSchema.safeParse({ ...valid, name: "  " }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...valid, name: "x".repeat(101) }).success).toBe(false);
  });
  it("weigert een ongeldige rolsleutel", () => expect(createUserSchema.safeParse({ ...valid, role: "admin; drop" }).success).toBe(false));
});

describe("registerSchema", () => {
  const reg = { name: "Jan", email: "jan@example.com", password: "Sterk-wachtwoord-1", confirmPassword: "Sterk-wachtwoord-1" };
  it("accepteert geldige invoer", () => expect(registerSchema.safeParse(reg).success).toBe(true));
  it("weigert als de wachtwoorden niet overeenkomen", () =>
    expect(registerSchema.safeParse({ ...reg, confirmPassword: "anders-wachtwoord" }).success).toBe(false));
  it("heeft geen rol-veld: een meegestuurde rol wordt genegeerd", () => {
    const result = registerSchema.safeParse({ ...reg, role: "ADMIN" });
    expect(result.success && "role" in result.data).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  it("weigert een nieuwe bevestiging die niet klopt", () =>
    expect(changePasswordSchema.safeParse({ currentPassword: "x", newPassword: "Sterk-wachtwoord-1", confirmPassword: "nope" }).success).toBe(false));
});

describe("createRoleSchema", () => {
  const role = { name: "MODERATOR", label: "Moderator", description: "" };
  it("accepteert een geldige rol", () => expect(createRoleSchema.safeParse(role).success).toBe(true));
  it.each(["1ABC", "A", "kleine", "MET SPATIE", "X".repeat(31)])("weigert sleutel %s", (name) =>
    expect(createRoleSchema.safeParse({ ...role, name }).success).toBe(false));
});

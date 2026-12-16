import { afterEach, describe, expect, it, vi } from "vitest";
import { getDatabaseUrl, isRegistrationEnabled } from "@/lib/env";

afterEach(() => vi.unstubAllEnvs());

describe("isRegistrationEnabled", () => {
  it("staat standaard aan", () => {
    vi.stubEnv("ALLOW_REGISTRATION", "");
    expect(isRegistrationEnabled()).toBe(true);
  });
  it.each(["false", "FALSE", "0", "no", "off", " false "])("staat uit bij %j", (value) => {
    vi.stubEnv("ALLOW_REGISTRATION", value);
    expect(isRegistrationEnabled()).toBe(false);
  });
  it.each(["true", "1", "yes"])("blijft aan bij %j", (value) => {
    vi.stubEnv("ALLOW_REGISTRATION", value);
    expect(isRegistrationEnabled()).toBe(true);
  });
});

describe("getDatabaseUrl", () => {
  it("weigert een ontbrekende of voorbeeld-URL", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(() => getDatabaseUrl()).toThrow(/DATABASE_URL/);
    vi.stubEnv("DATABASE_URL", "postgresql://USER:PASSWORD@host/db");
    expect(() => getDatabaseUrl()).toThrow(/DATABASE_URL/);
  });
  it("accepteert een echte URL", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@host/db");
    expect(getDatabaseUrl()).toBe("postgresql://u:p@host/db");
  });
});

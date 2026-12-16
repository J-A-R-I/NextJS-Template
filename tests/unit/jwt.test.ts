import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signSession, verifySession } from "@/lib/jwt";

const SECRET = "unit-test-secret-unit-test-secret-1234";

beforeEach(() => vi.stubEnv("SESSION_SECRET", SECRET));
afterEach(() => vi.unstubAllEnvs());

describe("sessie-token", () => {
  it("rondreis: wat je ondertekent kun je weer verifiëren", async () => {
    const token = await signSession({ userId: "abc", role: "ADMIN" });
    expect(await verifySession(token)).toMatchObject({ userId: "abc", role: "ADMIN" });
  });

  it("onthoudt een expliciete uitgifte-tijd (voor sessie-intrekking)", async () => {
    const at = Math.floor(Date.now() / 1000) + 1;
    const token = await signSession({ userId: "abc", role: "USER" }, at);
    expect(await verifySession(token)).toMatchObject({ userId: "abc", issuedAt: at });
  });

  it("weigert een token zonder inhoud of met rommel", async () => {
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession("")).toBeNull();
    expect(await verifySession("abc.def.ghi")).toBeNull();
  });

  it("weigert een token dat met een andere sleutel is ondertekend", async () => {
    const forged = await new SignJWT({ userId: "abc", role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("een-heel-andere-sleutel-een-heel-andere-sleutel"));
    expect(await verifySession(forged)).toBeNull();
  });

  it("weigert een aangepaste rol (handtekening klopt dan niet meer)", async () => {
    const token = await signSession({ userId: "abc", role: "USER" });
    const [header, , signature] = token.split(".");
    const payload = Buffer.from(JSON.stringify({ userId: "abc", role: "ADMIN", iat: Math.floor(Date.now() / 1000) })).toString("base64url");
    expect(await verifySession(`${header}.${payload}.${signature}`)).toBeNull();
  });

  it("weigert een token zonder algoritme (alg: none)", async () => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const none = `${enc({ alg: "none", typ: "JWT" })}.${enc({ userId: "abc", role: "ADMIN", iat: 1 })}.`;
    expect(await verifySession(none)).toBeNull();
  });

  it("weigert een verlopen token", async () => {
    const expired = await new SignJWT({ userId: "abc", role: "USER" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(SECRET));
    expect(await verifySession(expired)).toBeNull();
  });

  it("weigert een token met een ongeldige rolsleutel", async () => {
    const bad = await new SignJWT({ userId: "abc", role: "admin; DROP" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    expect(await verifySession(bad)).toBeNull();
  });

  it("faalt luid (niet stil) als SESSION_SECRET ontbreekt of de voorbeeldwaarde is", async () => {
    vi.stubEnv("SESSION_SECRET", "vervang-mij-door-een-lange-random-string");
    await expect(signSession({ userId: "a", role: "USER" })).rejects.toThrow(/SESSION_SECRET/);
    vi.stubEnv("SESSION_SECRET", "kort");
    await expect(verifySession("a.b.c")).rejects.toThrow(/SESSION_SECRET/);
  });
});

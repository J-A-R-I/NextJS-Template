// Controleert environment variables en geeft duidelijke foutmeldingen i.p.v. cryptische crashes.

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32 || secret.includes("vervang-mij")) {
    throw new Error(
      "SESSION_SECRET ontbreekt, is korter dan 32 tekens of is nog de voorbeeldwaarde. " +
        "Genereer er één met: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\" " +
        "en zet hem in .env",
    );
  }
  return secret;
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url || url.includes("USER:PASSWORD")) {
    throw new Error("DATABASE_URL ontbreekt of is nog de voorbeeldwaarde. Kopieer de gepoolde URL uit het Neon dashboard naar .env");
  }
  return url;
}

// Publieke registratie aan/uit via ALLOW_REGISTRATION in .env (standaard aan).
export function isRegistrationEnabled(): boolean {
  const value = (process.env.ALLOW_REGISTRATION ?? "true").trim().toLowerCase();
  return !["false", "0", "no", "off"].includes(value);
}

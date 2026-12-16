import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { SYSTEM_ROLES } from "../src/lib/roles";

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL of DATABASE_URL ontbreekt in .env");

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

// Tijdelijke testaccounts voor development. Verwijder ze (of verander het wachtwoord) voor je live gaat.
const TEST_PASSWORD = "password";

const testUsers: { name: string; email: string; role: string }[] = [
  { name: "Admin", email: "admin@example.com", role: "ADMIN" },
  { name: "Gebruiker", email: "user@example.com", role: "USER" },
];

async function main() {
  // 1) Rollen: altijd nodig, ook in productie (idempotent)
  const roleIds = new Map<string, number>();
  for (const { name, label, description } of SYSTEM_ROLES) {
    const role = await prisma.role.upsert({
      where: { name },
      update: { isSystem: true }, // label/beschrijving die je in de backend aanpaste blijven staan
      create: { name, label, description, isSystem: true },
    });
    // rollen uit een oudere versie hebben nog geen weergavenaam
    await prisma.role.updateMany({ where: { name, label: null }, data: { label } });
    roleIds.set(name, role.id);
    console.log(`✔ rol ${name}`);
  }

  // 2) Testgebruikers: nooit met een bekend wachtwoord in productie
  if (process.env.NODE_ENV === "production") {
    console.log("• productie: testgebruikers overgeslagen");
    return;
  }

  // Bestaande accounts worden NIET overschreven (een gewijzigd wachtwoord blijft staan)
  for (const u of testUsers) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      console.log(`• ${u.role.padEnd(5)} ${u.email} bestaat al, overgeslagen`);
      continue;
    }
    await prisma.user.create({
      data: {
        name: u.name,
        email: u.email,
        passwordHash: await bcrypt.hash(TEST_PASSWORD, 12),
        roleId: roleIds.get(u.role)!,
      },
    });
    console.log(`✔ ${u.role.padEnd(5)} ${u.email}  (wachtwoord: ${TEST_PASSWORD})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/**
 * Maakt een admin aan (of promoveert / reset een bestaand account).
 *
 *   npm run admin:create
 *
 * Interactief: vraagt om naam, e-mail en wachtwoord.
 * Niet-interactief (CI, server): zet ADMIN_NAME, ADMIN_EMAIL en ADMIN_PASSWORD in je omgeving.
 * Handig om de eerste admin aan te maken, of als je jezelf buitengesloten hebt.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import "dotenv/config";
import readline from "node:readline";
import { PrismaClient } from "../src/generated/prisma/client";
import { ROLES, SYSTEM_ROLES } from "../src/lib/roles";
import { createUserSchema, firstError, normalizeEmail } from "../src/lib/validation";

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL of DATABASE_URL ontbreekt in .env");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// Invoer: in een echte terminal lezen we toetsen zelf (zodat het wachtwoord niet zichtbaar is);
// bij gepipete invoer (scripts, CI) lezen we gewoon regels.
const piped: string[] = [];
let waiting: ((line: string) => void) | null = null;
let rl: readline.Interface | null = null;
if (!process.stdin.isTTY) {
  rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on("line", (line) => {
    if (waiting) {
      const resolve = waiting;
      waiting = null;
      resolve(line);
    } else piped.push(line);
  });
}

function ask(question: string, { hidden = false } = {}): Promise<string> {
  process.stdout.write(question);

  if (!process.stdin.isTTY) {
    return new Promise((resolve) => {
      const next = piped.shift();
      if (next !== undefined) resolve(next);
      else waiting = resolve;
    });
  }

  return new Promise((resolve) => {
    const stdin = process.stdin;
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.off("data", onData);
          stdin.pause();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          process.stdout.write("\n");
          process.exit(130); // Ctrl+C
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            if (!hidden) process.stdout.write("\b \b");
          }
        } else if (ch >= " ") {
          value += ch;
          if (!hidden) process.stdout.write(ch);
        }
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const name = (process.env.ADMIN_NAME ?? (await ask("Naam: "))).trim();
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? (await ask("E-mail: ")));
  const interactive = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD ?? (await ask("Wachtwoord (min. 8 tekens): ", { hidden: true }));
  if (interactive) {
    const again = await ask("Herhaal wachtwoord: ", { hidden: true });
    if (again !== password) throw new Error("De wachtwoorden komen niet overeen.");
  }

  const parsed = createUserSchema.safeParse({ name, email, password, role: ROLES.ADMIN });
  if (!parsed.success) throw new Error(firstError(parsed.error));

  // Zorg dat de systeemrollen bestaan (werkt ook op een verse database)
  for (const { name: key, label, description } of SYSTEM_ROLES) {
    await prisma.role.upsert({ where: { name: key }, update: { isSystem: true }, create: { name: key, label, description, isSystem: true } });
  }
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.ADMIN } });
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { name: parsed.data.name, roleId: adminRole.id, passwordHash, passwordChangedAt: new Date() },
    });
    console.log(`\n✔ Bestaand account ${parsed.data.email} is nu ADMIN en heeft een nieuw wachtwoord (andere sessies zijn uitgelogd).`);
  } else {
    await prisma.user.create({ data: { name: parsed.data.name, email: parsed.data.email, passwordHash, roleId: adminRole.id } });
    console.log(`\n✔ Admin ${parsed.data.email} aangemaakt. Je kunt nu inloggen op /login.`);
  }
}

main()
  .catch((e) => {
    console.error(`\n✖ ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl?.close();
    await prisma.$disconnect();
  });

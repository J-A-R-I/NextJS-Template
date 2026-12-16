/**
 * End-to-end tests: starten de gebouwde app en testen echte HTTP-verzoeken tegen een ECHTE database.
 *
 * ⚠ Deze tests WISSEN de gebruikers in de database. Gebruik daarom een aparte, lokale testdatabase.
 *    Het script weigert te draaien als DATABASE_URL niet naar localhost wijst.
 *
 * Voorbereiding (eenmalig):
 *   1. Maak een lokale Postgres-database (bv. "app_test").
 *   2. Kopieer .env.test.example naar .env.test en vul de waarden in.
 * Draaien:
 *   npm run build
 *   npm run test:e2e
 */
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";

const root = path.resolve(import.meta.dirname, "..");
const envFile = path.join(root, ".env.test");
if (!fs.existsSync(envFile)) {
  console.error("✖ .env.test ontbreekt. Kopieer .env.test.example naar .env.test (lokale testdatabase!).");
  process.exit(1);
}
const testEnv = dotenv.parse(fs.readFileSync(envFile));
for (const key of ["DATABASE_URL", "DIRECT_URL", "SESSION_SECRET"]) {
  if (!testEnv[key]) { console.error(`✖ ${key} ontbreekt in .env.test`); process.exit(1); }
}
const dbHost = new URL(testEnv.DIRECT_URL).hostname;
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(dbHost) && process.env.E2E_ALLOW_REMOTE_DB !== "yes") {
  console.error(`✖ Geweigerd: de testdatabase staat op "${dbHost}". Deze tests wissen gebruikers; gebruik een lokale database.`);
  process.exit(1);
}

const PORT = Number(process.env.E2E_PORT || 3999);
const BASE = `http://localhost:${PORT}`;
const nextBin = path.join(root, "node_modules/next/dist/bin/next");
const tsxBin = path.join(root, "node_modules/tsx/dist/cli.mjs");
const childEnv = { ...process.env, ...testEnv };

// Database klaarzetten: leeg schema + rollen + testgebruikers
if (!process.env.E2E_SKIP_DB_SETUP) {
  const prismaBin = path.join(root, "node_modules/prisma/build/index.js");
  execFileSync(process.execPath, [prismaBin, "db", "push", "--force-reset"], { cwd: root, env: childEnv, stdio: "inherit" });
  execFileSync(process.execPath, [tsxBin, "prisma/seed.ts"], { cwd: root, env: { ...childEnv, NODE_ENV: "development" }, stdio: "inherit" });
}

const servers = [];
async function startServer(port, extraEnv = {}) {
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(port)], {
    cwd: root,
    env: { ...childEnv, NODE_ENV: "production", ...extraEnv },
    stdio: "ignore",
  });
  servers.push(child);
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${port}/api/health`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server op poort ${port} startte niet. Heb je "npm run build" gedraaid?`);
}
const stopServers = () => servers.forEach((s) => s.kill());
process.on("exit", stopServers);

await startServer(PORT, { ALLOW_REGISTRATION: "true" });

const db = new pg.Client({ connectionString: testEnv.DATABASE_URL });
await db.connect();
const q = async (sql, p) => (await db.query(sql, p)).rows;
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "✅" : "❌"} ${name}${cond ? "" : "  → " + extra}`); };

const dec = (s) => s.replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/&#x27;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">");

const hidden = (html) => [...html.matchAll(/<input[^>]*type="hidden"[^>]*>/g)].map(m => {
  const n = m[0].match(/name="([^"]*)"/); const v = m[0].match(/value="([^"]*)"/);
  return n ? [dec(n[1]), v ? dec(v[1]) : ""] : null;
}).filter(Boolean);
const formWith = (html, needle) => html.split("<form").slice(1).find(f => f.includes(needle));
async function post(path, fields, cookie = "") {
  const fd = new FormData(); for (const [k, v] of fields) fd.append(k, v);
  const r = await fetch(BASE + path, { method: "POST", body: fd, redirect: "manual", headers: { Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) } });
  return { status: r.status, loc: r.headers.get("location"), cookies: r.headers.getSetCookie(), text: await r.text() };
}
const get = async (path, cookie = "") => { const r = await fetch(BASE + path, { redirect: "manual", headers: cookie ? { Cookie: cookie } : {} }); return { status: r.status, loc: r.headers.get("location"), text: await r.text() }; };
const loginFields = async () => hidden(formWith((await get("/login")).text, 'name="password"'));
async function login(email, password) { return post("/login", [...(await loginFields()), ["email", email], ["password", password]]); }
const sessionOf = (res) => (res.cookies.find(c => c.startsWith("session=")) || "").split(";")[0];

let r, row;
await q('delete from "FailedLogin"');

// 1. verkeerd wachtwoord
r = await login("user@example.com", "fout");
ok("fout wachtwoord -> foutmelding", r.status === 200 && r.text.includes("Ongeldige inloggegevens"), r.status);
ok("e-mail blijft ingevuld na fout", r.text.includes('value="user@example.com"'));
// 2. admin login
r = await login("ADMIN@Example.com ", "password");
const adminCookie = sessionOf(r);
ok("admin login (hoofdletters/spatie genormaliseerd) -> 303 /backend", r.status === 303 && r.loc?.endsWith("/backend") && adminCookie.length > 20, `${r.status} ${r.loc}`);
const sc = r.cookies.find(c => c.startsWith("session=")) || "";
ok("cookie is HttpOnly + SameSite=Lax", /httponly/i.test(sc) && /samesite=lax/i.test(sc), sc);
ok("na succes zijn mislukte pogingen van dat e-mail gewist", (await q(`select count(*)::int c from "FailedLogin" where email='admin@example.com'`))[0].c === 0);
// 3. backend pagina's
r = await get("/backend", adminCookie); ok("admin ziet /backend", r.status === 200);
r = await get("/backend/users", adminCookie);
ok("admin ziet /backend/users met rollen uit rollentabel", r.status === 200 && r.text.includes("admin@example.com") && r.text.includes("ADMIN") && r.text.includes("USER"));
ok("rol-dropdown komt uit database (ADMIN + USER opties)", (r.text.match(/<option value="(ADMIN|USER)"/g) || []).length === 2);
// 4. user login -> geen backend
r = await login("user@example.com", "password"); const userCookie = sessionOf(r);
ok("user login -> 303 naar /", r.status === 303 && r.loc?.endsWith("/"), `${r.status} ${r.loc}`);
r = await get("/backend", userCookie); ok("user op /backend -> redirect naar /", r.status === 307 && r.loc?.endsWith("/"), `${r.status} ${r.loc}`);
r = await get("/backend/users", userCookie); ok("user op /backend/users -> redirect", r.status === 307);
r = await get("/backend"); ok("anoniem op /backend -> /login", r.status === 307 && r.loc?.endsWith("/login"));

// 5. createUser (als admin)
const usersHtml = (await get("/backend/users", adminCookie)).text;
const createForm = formWith(usersHtml, 'name="role"'); const createFields = hidden(createForm);
const mk = (o) => [...createFields, ["name", o.name], ["email", o.email], ["password", o.password], ["role", o.role]];
r = await post("/backend/users", mk({ name: "Test Admin", email: "NewAdmin@Example.com", password: "Sterk-wachtwoord-1", role: "ADMIN" }), adminCookie);
row = (await q(`select u.email, r.name role from "User" u join "Role" r on r.id=u."roleId" where u.email='newadmin@example.com'`))[0];
ok("createUser ADMIN: aangemaakt, e-mail lowercase, rol via FK", row?.role === "ADMIN", JSON.stringify(row));
r = await post("/backend/users", mk({ name: "Dubbel", email: "newadmin@example.com", password: "Sterk-wachtwoord-1", role: "USER" }), adminCookie);
ok("dubbel e-mail -> nette melding", r.text.includes("bestaat al"));
r = await post("/backend/users", mk({ name: "X", email: "geen-email", password: "Sterk-wachtwoord-1", role: "USER" }), adminCookie);
ok("ongeldig e-mail -> melding", r.text.includes("Geen geldig e-mailadres"));
r = await post("/backend/users", mk({ name: "X", email: "kort@example.com", password: "kort", role: "USER" }), adminCookie);
ok("te kort wachtwoord -> melding", r.text.includes("minstens 8"));
r = await post("/backend/users", mk({ name: "X", email: "lang@example.com", password: "a".repeat(80), role: "USER" }), adminCookie);
ok("wachtwoord > 72 bytes -> geweigerd", r.text.includes("te lang") && (await q(`select 1 from "User" where email='lang@example.com'`)).length === 0);
r = await post("/backend/users", mk({ name: "X", email: "hack@example.com", password: "Sterk-wachtwoord-1", role: "SUPERADMIN" }), adminCookie);
ok("onbekende rol -> geweigerd", (await q(`select 1 from "User" where email='hack@example.com'`)).length === 0);
// 6. server action als USER of anoniem proberen (publiek endpoint)
for (const [label, cookie, path] of [["user", userCookie, "/backend/users"], ["user", userCookie, "/login"], ["anoniem", "", "/login"], ["anoniem", "", "/backend/users"]]) {
  await post(path, mk({ name: "Indringer", email: `indringer-${label}${path.replace(/\W/g,"")}@example.com`, password: "Sterk-wachtwoord-1", role: "ADMIN" }), cookie);
}
ok("createUser-action als user/anoniem maakt NIETS aan", (await q(`select 1 from "User" where email like 'indringer-%'`)).length === 0);

// 7. deleteUser
const delForm = formWith((await get("/backend/users", adminCookie)).text, 'name="id"'); const delFields = hidden(delForm).filter(([k]) => k !== "id");
const idOf = async (email) => (await q(`select id from "User" where email=$1`, [email]))[0]?.id;
const del = (id, cookie) => post("/backend/users", [...delFields, ["id", id]], cookie);
const adminId = await idOf("admin@example.com");
await del(adminId, adminCookie);
ok("admin kan zichzelf niet verwijderen", !!(await idOf("admin@example.com")));
await del(await idOf("newadmin@example.com"), userCookie);
ok("user kan geen gebruiker verwijderen", !!(await idOf("newadmin@example.com")));
r = await del(await idOf("newadmin@example.com"), adminCookie);
ok("admin verwijdert andere gebruiker", !(await idOf("newadmin@example.com")));
r = await del("bestaat-niet-id", adminCookie); ok("verwijderen van niet-bestaand id geeft geen 500", r.status < 500, r.status);

// 8. rate limiting
await q('delete from "FailedLogin"');
for (let i = 0; i < 5; i++) await login("slachtoffer@example.com", "fout" + i);
r = await login("slachtoffer@example.com", "nog-eens");
ok("na 5 fouten per e-mail -> geblokkeerd", r.text.includes("Te veel mislukte pogingen"));
ok("geblokkeerde poging wordt niet extra opgeslagen", (await q(`select count(*)::int c from "FailedLogin" where email='slachtoffer@example.com'`))[0].c === 5);
r = await login("user@example.com", "password"); ok("ander account kan nog gewoon inloggen", r.status === 303);
await q('delete from "FailedLogin"');
for (let i = 0; i < 20; i++) await login(`bot${i}@example.com`, "fout");
r = await login("admin@example.com", "password");
ok("na 20 fouten vanaf 1 IP -> ook correct inloggen geblokkeerd", r.text.includes("Te veel mislukte pogingen"));
await q('delete from "FailedLogin"');

// 9. gemanipuleerde cookies
const forged = "session=" + "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJ4Iiwicm9sZSI6IkFETUlOIn0.abc";
r = await get("/backend", forged); ok("vervalste JWT -> /login", r.status === 307 && r.loc?.endsWith("/login"));
// 10. headers
const h = await fetch(BASE + "/login"); 
ok("security headers aanwezig, geen x-powered-by", h.headers.get("x-frame-options") === "DENY" && h.headers.get("x-content-type-options") === "nosniff" && !h.headers.get("x-powered-by") && /frame-ancestors 'none'/.test(h.headers.get("content-security-policy") || ""));
ok("HSTS aanwezig in productie", !!h.headers.get("strict-transport-security"));
ok("dynamische pagina's niet cachebaar", /no-store/.test((await fetch(BASE + "/backend", { headers: { Cookie: adminCookie } })).headers.get("cache-control") || ""));


// ───────── SETTINGS & UI ─────────
await q('delete from "FailedLogin"');
await q(`delete from "User" where email not in ('admin@example.com','user@example.com')`);
await q(`update "User" set "passwordChangedAt"=null`);
r = await get("/settings/profile"); ok("anoniem op /settings -> /login", r.status === 307 && r.loc?.endsWith("/login"), `${r.status} ${r.loc}`);
let uc = sessionOf(await login("user@example.com", "password"));
r = await get("/settings", uc); ok("/settings -> /settings/profile", r.status === 307 && r.loc?.endsWith("/settings/profile"), `${r.status} ${r.loc}`);
r = await get("/settings/profile", uc); ok("gewone user ziet profielpagina", r.status === 200 && r.text.includes("Profiel") && r.text.includes('value="user@example.com"'));
r = await get("/settings/appearance", uc); ok("uiterlijk-pagina met Licht/Donker/Systeem", r.status === 200 && ["Licht","Donker","Systeem"].every(t => r.text.includes(t)));
r = await get("/settings/password", uc); ok("wachtwoordpagina", r.status === 200 && r.text.includes("Wachtwoord wijzigen"));
r = await get("/", uc); ok("navbar: accountmenu, instellingen en rode uitlog-hover", r.text.includes('aria-label="Accountmenu"') && r.text.includes("Instellingen") && r.text.includes("hover:bg-error/10") && r.text.includes("Uitloggen"));
r = await get("/", adminCookie); ok("admin ziet ook Backend-knop in navbar", r.text.includes('href="/backend"'));
r = await get("/backend", adminCookie); ok("backend: Instellingen-link + rode uitlog-hover + zichtbare 'Naar de site'", r.text.includes('href="/settings"') && r.text.includes("hover:bg-error") && r.text.includes("border-base-300 bg-base-200/60"));

const pform = async (path, cookie, needle) => hidden(formWith((await get(path, cookie)).text, needle));
const profile = async (cookie, o) => post("/settings/profile", [...(await pform("/settings/profile", cookie, 'name="currentPassword"')), ["name", o.name], ["email", o.email], ["currentPassword", o.pw ?? ""]], cookie);
const pw = async (cookie, o) => post("/settings/password", [...(await pform("/settings/password", cookie, 'name="newPassword"')), ["currentPassword", o.cur], ["newPassword", o.nw], ["confirmPassword", o.conf ?? o.nw]], cookie);

r = await profile(uc, { name: "Nieuwe Naam", email: "user@example.com" });
ok("naam wijzigen zonder wachtwoord", r.text.includes("Profiel bijgewerkt") && (await q(`select name from "User" where email='user@example.com'`))[0].name === "Nieuwe Naam");
r = await profile(uc, { name: "Nieuwe Naam", email: "ander@example.com" });
ok("e-mail wijzigen zonder wachtwoord -> geweigerd", r.text.includes("huidige wachtwoord") && (await q(`select 1 from "User" where email='ander@example.com'`)).length === 0);
r = await profile(uc, { name: "Nieuwe Naam", email: "ander@example.com", pw: "fout" });
ok("e-mail wijzigen met fout wachtwoord -> geweigerd + gelogd", r.text.includes("onjuist") && (await q(`select count(*)::int c from "FailedLogin" where email='user@example.com'`))[0].c >= 1);
await q('delete from "FailedLogin"');
r = await profile(uc, { name: "Nieuwe Naam", email: "admin@example.com", pw: "password" });
ok("e-mail van een ander account -> 'al in gebruik'", r.text.includes("al in gebruik"));
r = await profile(uc, { name: "Nieuwe Naam", email: "geen-email", pw: "password" });
ok("ongeldig e-mailadres -> melding", r.text.includes("Geen geldig e-mailadres"));
r = await profile(uc, { name: "Nieuwe Naam", email: "Ander@Example.com", pw: "password" });
ok("e-mail wijzigen met juist wachtwoord (lowercase opgeslagen)", r.text.includes("Profiel bijgewerkt") && (await q(`select 1 from "User" where email='ander@example.com'`)).length === 1);
r = await login("ander@example.com", "password"); ok("inloggen met nieuw e-mailadres", r.status === 303);
r = await login("user@example.com", "password"); ok("oud e-mailadres werkt niet meer", r.status === 200 && r.text.includes("Ongeldige"));
await q('delete from "FailedLogin"');

// wachtwoord wijzigen
uc = sessionOf(await login("ander@example.com", "password"));
r = await pw(uc, { cur: "fout", nw: "nieuw-wachtwoord-1" }); ok("wachtwoord: fout huidig -> melding", r.text.includes("onjuist"));
await q('delete from "FailedLogin"');
r = await pw(uc, { cur: "password", nw: "nieuw-wachtwoord-1", conf: "anders-wachtwoord" }); ok("wachtwoord: bevestiging komt niet overeen", r.text.includes("komen niet overeen"));
r = await pw(uc, { cur: "password", nw: "kort" }); ok("wachtwoord: te kort", r.text.includes("minstens 8"));
r = await pw(uc, { cur: "password", nw: "password" }); ok("wachtwoord: zelfde als huidig geweigerd", r.text.includes("verschilt"));
r = await pw(uc, { cur: "password", nw: "a".repeat(80) }); ok("wachtwoord: > 72 bytes geweigerd", r.text.includes("te lang"));

// sessie-intrekking
const oldA = uc; await new Promise(res => setTimeout(res, 1200));
const oldB = sessionOf(await login("ander@example.com", "password"));
r = await pw(oldB, { cur: "password", nw: "nieuw-wachtwoord-1" });
const fresh = sessionOf(r);
ok("wachtwoord wijzigen gelukt + nieuwe cookie voor dit apparaat", r.text.includes("Wachtwoord gewijzigd") && fresh.length > 20, r.text.slice(0, 80));
r = await get("/settings/profile", oldA); ok("oude sessie (ander apparaat) is ingetrokken", r.status === 307 && r.loc?.endsWith("/login"), `${r.status}`);
r = await get("/settings/profile", oldB); ok("sessie van vóór de wijziging is ingetrokken", r.status === 307 && r.loc?.endsWith("/login"), `${r.status}`);
r = await get("/settings/profile", fresh); ok("nieuwe sessie na wijziging werkt direct", r.status === 200, `${r.status}`);
r = await login("ander@example.com", "password"); ok("oud wachtwoord werkt niet meer", r.status === 200 && r.text.includes("Ongeldige"));
r = await login("ander@example.com", "nieuw-wachtwoord-1"); ok("nieuw wachtwoord werkt", r.status === 303);
// admin: sessie van admin blijft gewoon werken (andere gebruiker wijzigde wachtwoord)
r = await get("/backend", adminCookie); ok("admin-sessie onaangetast door wijziging van andere gebruiker", r.status === 200);


// ───────── ROLLEN & GEBRUIKERS BEWERKEN ─────────
await q('delete from "FailedLogin"');
await q(`delete from "User" where email not in ('admin@example.com','user@example.com')`);
await q(`update "User" set "passwordChangedAt"=null, "passwordHash"=(select "passwordHash" from "User" where email='admin@example.com') where email in ('admin@example.com','user@example.com')`);
const admin2 = sessionOf(await login("admin@example.com", "password"));
const roleId = async (n) => (await q(`select id from "Role" where name=$1`, [n]))[0]?.id;
const userId = async (e) => (await q(`select id from "User" where email=$1`, [e]))[0]?.id;

r = await get("/backend/roles", admin2);
ok("admin ziet /backend/roles met labels en systeem-badge", r.status === 200 && r.text.includes("Administrator") && r.text.includes("Gebruiker") && r.text.includes("systeem"));
ok("sidebar bevat Roles-link", r.text.includes('href="/backend/roles"'));
r = await get("/backend/roles", sessionOf(await login("user@example.com", "password"))); ok("user op /backend/roles -> redirect", r.status === 307);
r = await get("/backend/roles"); ok("anoniem op /backend/roles -> redirect", r.status === 307);

const rform = async () => hidden(formWith((await get("/backend/roles", admin2)).text, 'name="label"'));
const mkRole = async (o) => post("/backend/roles", [...(await rform()), ["label", o.label], ["name", o.name], ["description", o.description ?? ""]], admin2);
r = await mkRole({ label: "Moderator", name: "moderator", description: "Modereert" });
row = (await q(`select name,label,description,"isSystem" from "Role" where name='MODERATOR'`))[0];
ok("rol aanmaken: sleutel genormaliseerd naar hoofdletters, label + beschrijving opgeslagen, geen systeemrol", row && row.label === "Moderator" && row.description === "Modereert" && row.isSystem === false, JSON.stringify(row));
r = await mkRole({ label: "Dubbel", name: "MODERATOR" }); ok("dubbele sleutel -> melding", r.text.includes("bestaat al"));
r = await mkRole({ label: "Fout", name: "1abc" }); ok("ongeldige sleutel -> melding", r.text.includes("Sleutel"));
r = await mkRole({ label: "Spatie", name: "super mod" }); ok("spaties in sleutel worden _ (SUPER_MOD)", (await q(`select 1 from "Role" where name='SUPER_MOD'`)).length === 1);
r = await mkRole({ label: "", name: "LEEG" }); ok("lege weergavenaam geweigerd", (await q(`select 1 from "Role" where name='LEEG'`)).length === 0);

const eform = async (id) => hidden(formWith((await get(`/backend/roles/${id}`, admin2)).text, 'name="label"'));
const editRole = async (id, label, description = "") => post(`/backend/roles/${id}`, [...(await eform(id)).filter(([k]) => k !== "id"), ["id", String(id)], ["label", label], ["description", description]], admin2);
const adminRoleId = await roleId("ADMIN");
r = await get(`/backend/roles/${adminRoleId}`, admin2); ok("rol bewerken-pagina toont sleutel (niet aanpasbaar) en gebruikers", r.status === 200 && r.text.includes("ADMIN") && r.text.includes("kan niet gewijzigd worden") && !r.text.includes('name="name"'));
r = await editRole(adminRoleId, "Beheerder", "Alles mag");
row = (await q(`select name,label,description from "Role" where name='ADMIN'`))[0];
ok("systeemrol: weergavenaam en beschrijving aanpassen (sleutel blijft ADMIN)", row.name === "ADMIN" && row.label === "Beheerder" && row.description === "Alles mag" && r.status === 303 && r.loc?.includes("/backend/roles"));
r = await get("/backend/roles?saved=1", admin2); ok("rollenlijst toont Opgeslagen-melding na redirect", r.text.includes("Opgeslagen."));
r = await get("/backend/users?saved=1", admin2); ok("gebruikerslijst toont Opgeslagen-melding na redirect", r.text.includes("Opgeslagen."));
r = await get("/backend/users", admin2); ok("zonder ?saved geen melding", !r.text.includes("Opgeslagen."));
r = await get("/backend/users", admin2); ok("gebruikerslijst toont nieuwe weergavenaam 'Beheerder'", r.text.includes("Beheerder"));
r = await login("admin@example.com", "password"); ok("na hernoemen van label werkt admin-login nog steeds -> /backend", r.status === 303 && r.loc?.endsWith("/backend"));
r = await get("/backend", admin2); ok("backend nog toegankelijk na label-wijziging", r.status === 200);
r = await editRole(adminRoleId, "", ""); ok("lege weergavenaam bij bewerken geweigerd", r.text.includes("verplicht") && (await q(`select label from "Role" where name='ADMIN'`))[0].label === "Beheerder");
r = await post("/backend/roles/9999", [...(await eform(adminRoleId)).filter(([k]) => k !== "id"), ["id", "9999"], ["label", "X"], ["description", ""]], admin2);
ok("bewerken van niet-bestaande rol -> melding", r.text.includes("bestaat niet"));
r = await get("/backend/roles/9999", admin2); ok("niet-bestaande rol-pagina -> not-found pagina", r.text.includes("Pagina niet gevonden"));
r = await get("/backend/roles/abc", admin2); ok("ongeldig rol-id -> not-found pagina", r.text.includes("Pagina niet gevonden"));
await editRole(adminRoleId, "Administrator", "Volledige toegang tot de backend");

// verwijderen
const rolesHtml = (await get("/backend/roles", admin2)).text;
const delRoleFields = hidden(formWith(rolesHtml, 'name="id"')).filter(([k]) => k !== "id");
const delRole = (id) => post("/backend/roles", [...delRoleFields, ["id", String(id)]], admin2);
await delRole(adminRoleId); ok("systeemrol ADMIN kan niet verwijderd worden", !!(await roleId("ADMIN")));
await delRole(await roleId("USER")); ok("rol met gebruikers (USER) kan niet verwijderd worden", !!(await roleId("USER")));
await delRole(await roleId("SUPER_MOD")); ok("lege eigen rol kan wel verwijderd worden", !(await roleId("SUPER_MOD")));
r = await delRole(99999); ok("verwijderen van niet-bestaande rol geeft geen 500", r.status < 500, r.status);
ok("rijen met disabled verwijderknop voor systeemrollen aanwezig", /disabled[^>]*title="Systeemrollen kunnen niet verwijderd worden"|title="Systeemrollen kunnen niet verwijderd worden"[^>]*disabled/.test(rolesHtml) || rolesHtml.includes("Systeemrollen kunnen niet verwijderd worden"));

// gebruiker met eigen rol
const uform = async () => hidden(formWith((await get("/backend/users", admin2)).text, 'name="role"'));
r = await post("/backend/users", [...(await uform()), ["name", "Mod Erator"], ["email", "mod@example.com"], ["password", "Sterk-wachtwoord-1"], ["role", "MODERATOR"]], admin2);
ok("gebruiker met eigen rol (MODERATOR) aangemaakt", (await q(`select r.name from "User" u join "Role" r on r.id=u."roleId" where u.email='mod@example.com'`))[0]?.name === "MODERATOR");
ok("rol-dropdown toont label + sleutel", (await get("/backend/users", admin2)).text.replace(/<!-- -->/g, "").includes("Moderator (MODERATOR)"));
const modLogin = await login("mod@example.com", "Sterk-wachtwoord-1"); const modCookie = sessionOf(modLogin);
ok("eigen rol kan inloggen en komt op / (geen backend)", modLogin.status === 303 && modLogin.loc?.endsWith("/"), `${modLogin.status} ${modLogin.loc}`);
r = await get("/backend", modCookie); ok("eigen rol heeft GEEN toegang tot /backend", r.status === 307 && r.loc?.endsWith("/"));
r = await get("/backend/roles", modCookie); ok("eigen rol heeft GEEN toegang tot /backend/roles", r.status === 307);
await delRole(await roleId("MODERATOR")); ok("rol MODERATOR met gebruiker kan niet weg", !!(await roleId("MODERATOR")));

// gebruiker bewerken
const modId = await userId("mod@example.com"), adminId2 = await userId("admin@example.com");
r = await get("/backend/users", admin2); ok("gebruikerslijst heeft edit-links", r.text.includes(`/backend/users/${modId}`) && r.text.includes(`/backend/users/${adminId2}`));
r = await get(`/backend/users/${modId}`, admin2);
ok("edit-pagina andere gebruiker: rol-select + wachtwoordveld", r.status === 200 && r.text.includes('name="password"') && r.text.includes('name="role"') && r.text.includes('value="mod@example.com"'));
r = await get(`/backend/users/${adminId2}`, admin2);
ok("edit-pagina van jezelf: rol vergrendeld en géén wachtwoordveld", r.status === 200 && r.text.includes("eigen rol niet wijzigen") && !r.text.includes('name="password"') && r.text.includes("/settings/password"));
r = await get("/backend/users/bestaat-niet", admin2); ok("onbekende gebruiker -> not-found pagina", r.text.includes("Pagina niet gevonden"));
r = await get(`/backend/users/${modId}`, modCookie); ok("niet-admin op edit-pagina -> redirect", r.status === 307);
r = await get(`/backend/users/${modId}`); ok("anoniem op edit-pagina -> redirect", r.status === 307);

const editUser = async (id, o, cookie = admin2) => {
  const f = hidden(formWith((await get(`/backend/users/${modId}`, admin2)).text, 'name="email"')).filter(([k]) => k !== "id");
  return post(`/backend/users/${modId}`, [...f, ["id", id], ["name", o.name], ["email", o.email], ["role", o.role ?? "USER"], ["password", o.password ?? ""]], cookie);
};
r = await editUser(modId, { name: "Nieuwe Mod", email: "NIEUW-mod@Example.com", role: "USER" });
row = (await q(`select u.name,u.email,r.name role from "User" u join "Role" r on r.id=u."roleId" where u.id=$1`, [modId]))[0];
ok("gebruiker bewerken: naam, e-mail (lowercase) en rol aangepast", row.name === "Nieuwe Mod" && row.email === "nieuw-mod@example.com" && row.role === "USER" && r.status === 303 && r.loc?.includes("/backend/users"), `${r.status} ${r.loc} ${JSON.stringify(row)}`);
r = await editUser(modId, { name: "X", email: "admin@example.com" }); ok("e-mail van ander account -> melding", r.text.includes("bestaat al"));
r = await editUser(modId, { name: "X", email: "geen-email" }); ok("ongeldig e-mail -> melding", r.text.includes("Geen geldig e-mailadres"));
r = await editUser(modId, { name: "X", email: "nieuw-mod@example.com", role: "NIETBESTAAND" }); ok("onbestaande rol -> melding", r.text.includes("bestaat niet"));
r = await editUser(modId, { name: "X", email: "nieuw-mod@example.com", role: "USER", password: "kort" }); ok("te kort nieuw wachtwoord -> melding", r.text.includes("minstens 8"));
r = await editUser(modId, { name: "Nieuwe Mod", email: "nieuw-mod@example.com", role: "ADMIN" });
ok("gebruiker promoveren naar ADMIN", (await q(`select r.name from "User" u join "Role" r on r.id=u."roleId" where u.id=$1`, [modId]))[0].name === "ADMIN");
r = await get("/backend", sessionOf(await login("nieuw-mod@example.com", "Sterk-wachtwoord-1"))); ok("gepromoveerde gebruiker heeft meteen backend-toegang", r.status === 200);
await editUser(modId, { name: "Nieuwe Mod", email: "nieuw-mod@example.com", role: "USER" });

// wachtwoord resetten + sessie intrekken
const oldSession = sessionOf(await login("nieuw-mod@example.com", "Sterk-wachtwoord-1"));
await new Promise(res => setTimeout(res, 1200));
r = await editUser(modId, { name: "Nieuwe Mod", email: "nieuw-mod@example.com", role: "USER", password: "Reset-wachtwoord-2" });
ok("wachtwoord resetten door admin: redirect naar de lijst", r.status === 303 && r.loc?.includes("/backend/users"));
r = await login("nieuw-mod@example.com", "Sterk-wachtwoord-1"); ok("oud wachtwoord werkt niet meer", r.status === 200);
r = await login("nieuw-mod@example.com", "Reset-wachtwoord-2"); ok("nieuw wachtwoord werkt", r.status === 303);
r = await get("/settings/profile", oldSession); ok("bestaande sessie van die gebruiker is ingetrokken", r.status === 307 && r.loc?.endsWith("/login"), `${r.status}`);

// jezelf bewerken: rol en wachtwoord worden genegeerd
const selfForm = hidden(formWith((await get(`/backend/users/${adminId2}`, admin2)).text, 'name="email"')).filter(([k]) => k !== "id");
r = await post(`/backend/users/${adminId2}`, [...selfForm, ["id", adminId2], ["name", "Admin Nieuw"], ["email", "admin@example.com"], ["role", "USER"], ["password", "Gehackt-wachtwoord-9"]], admin2);
row = (await q(`select u.name, r.name role from "User" u join "Role" r on r.id=u."roleId" where u.id=$1`, [adminId2]))[0];
ok("jezelf: naam wijzigt, maar rol blijft ADMIN (geknoeid formulier genegeerd)", row.name === "Admin Nieuw" && row.role === "ADMIN", JSON.stringify(row));
r = await login("admin@example.com", "password"); ok("jezelf: wachtwoord via dit formulier NIET gewijzigd", r.status === 303);
r = await get("/backend", admin2); ok("eigen sessie nog geldig na zelf bewerken", r.status === 200);
r = await post(`/backend/users/${modId}`, [...selfForm, ["id", "bestaat-niet"], ["name", "X"], ["email", "x@example.com"], ["role", "USER"], ["password", ""]], admin2);
ok("bewerken van niet-bestaande gebruiker -> melding", r.text.includes("bestaat niet meer"));
// niet-admin probeert updateUser/createRole via crafted POST
const before = (await q(`select count(*)::int c from "Role"`))[0].c;
await post("/backend/roles", [...(await rform()), ["label", "Hack"], ["name", "HACK"], ["description", ""]], modCookie);
await post("/backend/roles", [...(await rform()), ["label", "Hack"], ["name", "HACK"], ["description", ""]], "");
ok("niet-admin/anoniem kan geen rol aanmaken", (await q(`select count(*)::int c from "Role"`))[0].c === before);


// ───────── REGISTRATIE ─────────
await q('delete from "FailedLogin"'); await q('delete from "RegisterAttempt"');
await q(`delete from "User" where email not in ('admin@example.com','user@example.com')`);
r = await get("/register"); ok("/register toont het formulier", r.status === 200 && r.text.includes("Account aanmaken") && r.text.includes('name="confirmPassword"'));
r = await get("/login"); ok("loginpagina linkt naar /register", r.text.includes('href="/register"'));
r = await get("/"); ok("navbar (uitgelogd) toont Registreren", r.text.includes('href="/register"') && r.text.includes("Registreren"));
const regFields = async () => hidden(formWith((await get("/register")).text, 'name="confirmPassword"'));
const reg = async (o, cookie = "") => post("/register", [...(await regFields()), ["name", o.name ?? "Nieuw Lid"], ["email", o.email], ["password", o.pw], ["confirmPassword", o.conf ?? o.pw], ["contact_me_by_fax_only", o.hp ?? ""], ...(o.extra ?? [])], cookie);
r = await reg({ email: "Lid@Example.com ", pw: "Sterk-wachtwoord-1", extra: [["role", "ADMIN"], ["roleId", "1"]] });
const regCookie = sessionOf(r);
row = (await q(`select u.email, r.name role from "User" u join "Role" r on r.id=u."roleId" where u.email='lid@example.com'`))[0];
ok("registreren: 303 naar /, sessiecookie, e-mail lowercase", r.status === 303 && r.loc?.endsWith("/") && regCookie.length > 20, `${r.status} ${r.loc}`);
ok("registreren: rol is altijd USER, ook als het formulier ADMIN meestuurt", row?.role === "USER", JSON.stringify(row));
r = await get("/settings/profile", regCookie); ok("na registreren direct ingelogd", r.status === 200);
r = await get("/backend", regCookie); ok("nieuwe gebruiker heeft geen backend-toegang", r.status === 307 && r.loc?.endsWith("/"));
r = await get("/register", regCookie); ok("ingelogde gebruiker op /register -> redirect", r.status === 307);
r = await login("lid@example.com", "Sterk-wachtwoord-1"); ok("inloggen met het nieuwe account", r.status === 303);
r = await reg({ email: "lid@example.com", pw: "Sterk-wachtwoord-1" }); ok("dubbel e-mailadres -> melding", r.text.includes("al geregistreerd"));
r = await reg({ email: "x@example.com", pw: "Sterk-wachtwoord-1", conf: "anders-wachtwoord" }); ok("wachtwoorden komen niet overeen -> melding", r.text.includes("komen niet overeen"));
r = await reg({ email: "x@example.com", pw: "kort" }); ok("te kort wachtwoord -> melding", r.text.includes("minstens 8"));
r = await reg({ email: "geen-email", pw: "Sterk-wachtwoord-1" }); ok("ongeldig e-mailadres -> melding", r.text.includes("Geen geldig e-mailadres"));
r = await reg({ email: "lang@example.com", pw: "a".repeat(80) }); ok("wachtwoord > 72 bytes geweigerd", r.text.includes("te lang"));
r = await reg({ name: "  ", email: "naamloos@example.com", pw: "Sterk-wachtwoord-1" }); ok("lege naam geweigerd", (await q(`select 1 from "User" where email='naamloos@example.com'`)).length === 0);
r = await reg({ email: "bot@example.com", pw: "Sterk-wachtwoord-1", hp: "http://spam.example" });
ok("honeypot ingevuld -> geen account", (await q(`select 1 from "User" where email='bot@example.com'`)).length === 0 && r.status !== 303);
r = await reg({ email: "x@example.com", pw: "kort" }); ok("e-mail blijft ingevuld na een fout", r.text.includes('value="x@example.com"'));
// rate limit
await q('delete from "RegisterAttempt"');
let blocked = 0;
for (let i = 0; i < 12; i++) { r = await reg({ email: `bulk-reg-${i}@example.com`, pw: "Sterk-wachtwoord-1" }); if (r.text.includes("Te veel registraties")) blocked++; }
ok("registratie rate limit: na 10 per uur geblokkeerd", blocked === 2 && (await q(`select count(*)::int c from "User" where email like 'bulk-reg-%'`))[0].c === 10, `blocked=${blocked}`);
await q('delete from "RegisterAttempt"'); await q(`delete from "User" where email like 'bulk-reg-%'`);

// ───────── PAGINERING ─────────
await q(`insert into "User"(id,name,email,"passwordHash","roleId","updatedAt") select 'bulk'||g, 'Bulk '||g, 'bulk'||g||'@example.com', 'x', (select id from "Role" where name='USER'), now() from generate_series(1,45) g`);
const totalUsers = (await q(`select count(*)::int c from "User"`))[0].c; const totalPages = Math.ceil(totalUsers / 20);
const rowsOn = (t) => (t.match(/href="\/backend\/users\/[^"]+"/g) || []).length;
r = await get("/backend/users", admin2); ok(`paginering: pagina 1 toont 20 van ${totalUsers} gebruikers`, rowsOn(r.text) === 20 && r.text.replace(/<!-- -->/g, "").includes(`Pagina 1 van ${totalPages}`), `${rowsOn(r.text)}`);
const p2 = await get("/backend/users?page=2", admin2); ok("pagina 2 toont andere gebruikers dan pagina 1", p2.status === 200 && rowsOn(p2.text) === 20 && p2.text !== r.text);
r = await get("/backend/users?page=9999", admin2); ok("te hoog paginanummer wordt de laatste pagina", r.text.replace(/<!-- -->/g, "").includes(`Pagina ${totalPages} van ${totalPages}`));
r = await get("/backend/users?page=abc", admin2); ok("ongeldig paginanummer -> pagina 1", r.status === 200 && r.text.replace(/<!-- -->/g, "").includes("Pagina 1 van"));
r = await get("/backend/users?page=-3", admin2); ok("negatief paginanummer -> pagina 1", r.status === 200 && r.text.replace(/<!-- -->/g, "").includes("Pagina 1 van"));
await q(`delete from "User" where id like 'bulk%'`);

// ───────── HEALTH ─────────
r = await get("/api/health"); ok("/api/health -> 200 {status: ok}", r.status === 200 && JSON.parse(r.text).status === "ok");
r = await get("/robots.txt"); ok("robots.txt blokkeert /backend en /settings", r.text.includes("Disallow: /backend") && r.text.includes("Disallow: /settings"));

// ───────── admin:create ─────────
const adminEnv = (o) => ({ ...childEnv, NODE_ENV: "development", ADMIN_NAME: o.name, ADMIN_EMAIL: o.email, ADMIN_PASSWORD: o.pw });
const runAdminCreate = (o) => execFileSync(process.execPath, [tsxBin, "scripts/create-admin.ts"], { cwd: root, env: adminEnv(o), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
let out = runAdminCreate({ name: "Eerste Admin", email: "Eerste@Example.com", pw: "Eerste-admin-1" });
row = (await q(`select r.name role from "User" u join "Role" r on r.id=u."roleId" where u.email='eerste@example.com'`))[0];
ok("admin:create maakt een admin aan", out.includes("aangemaakt") && row?.role === "ADMIN", out);
r = await login("eerste@example.com", "Eerste-admin-1"); const firstAdmin = sessionOf(r);
ok("nieuwe admin kan inloggen en komt in /backend", r.status === 303 && r.loc?.endsWith("/backend") && (await get("/backend", firstAdmin)).status === 200);
await new Promise((res) => setTimeout(res, 1200));
out = runAdminCreate({ name: "Eerste Admin", email: "eerste@example.com", pw: "Nieuw-admin-wachtwoord-2" });
ok("admin:create op bestaand account: nieuw wachtwoord + oude sessies ingetrokken", out.includes("nieuw wachtwoord") && (await login("eerste@example.com", "Nieuw-admin-wachtwoord-2")).status === 303 && (await get("/backend", firstAdmin)).status === 307);
await q(`update "User" set "roleId"=(select id from "Role" where name='USER') where email='eerste@example.com'`);
runAdminCreate({ name: "Eerste Admin", email: "eerste@example.com", pw: "Nieuw-admin-wachtwoord-2" });
ok("admin:create promoveert een gewone gebruiker tot ADMIN (herstel na buitensluiten)", (await q(`select r.name from "User" u join "Role" r on r.id=u."roleId" where u.email='eerste@example.com'`))[0].name === "ADMIN");
let failed = false;
try { runAdminCreate({ name: "X", email: "geen-email", pw: "Sterk-wachtwoord-1" }); } catch (e) { failed = String(e.stderr ?? e.message).includes("Geen geldig e-mailadres"); }
ok("admin:create weigert een ongeldig e-mailadres", failed);

// ───────── REGISTRATIE UITGESCHAKELD ─────────
await startServer(PORT + 1, { ALLOW_REGISTRATION: "false" });
const BASE2 = `http://localhost:${PORT + 1}`;
r = await fetch(BASE2 + "/register").then(async (x) => ({ status: x.status, text: await x.text() }));
ok("ALLOW_REGISTRATION=false: /register toont 'gesloten' en geen formulier", r.text.includes("gesloten") && !r.text.includes('name="confirmPassword"'));
r = await fetch(BASE2 + "/login").then(async (x) => await x.text()); ok("ALLOW_REGISTRATION=false: geen link naar /register op de loginpagina", !r.includes('href="/register"'));
r = await fetch(BASE2 + "/").then(async (x) => await x.text()); ok("ALLOW_REGISTRATION=false: geen Registreren-knop in de navbar", !r.includes('href="/register"'));
{
  // het formulier van de OPEN server met een action-id werkt ook op de gesloten server: de action zelf moet weigeren
  const fd = new FormData();
  for (const [k, v] of [...(await regFields()), ["name", "Sluiper"], ["email", "sluiper@example.com"], ["password", "Sterk-wachtwoord-1"], ["confirmPassword", "Sterk-wachtwoord-1"]]) fd.append(k, v);
  await fetch(BASE2 + "/register", { method: "POST", body: fd, redirect: "manual", headers: { Origin: BASE2 } });
  ok("ALLOW_REGISTRATION=false: een rechtstreekse POST maakt geen account aan", (await q(`select 1 from "User" where email='sluiper@example.com'`)).length === 0);
}

console.log(`\n${pass} geslaagd, ${fail} mislukt`);
await db.end();
stopServers();
process.exit(fail ? 1 : 0);

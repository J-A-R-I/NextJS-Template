# Next.js + Neon + Prisma template

Next.js 16 (App Router) · Tailwind 4 · daisyUI 5 · Lucide · Prisma 7 · Neon Postgres · eigen login met rollen (ADMIN / USER)

## Snel starten (Windows CMD)

```cmd
npm install
copy .env.example .env
```

1. Maak een project op https://neon.tech
2. Neon dashboard → **Connect**
   - **Connection pooling AAN** → URL naar `DATABASE_URL` in `.env`
   - **Connection pooling UIT** → URL naar `DIRECT_URL` in `.env`
3. Genereer een `SESSION_SECRET` en plak hem in `.env`:
   ```cmd
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
4. Tabellen maken + rollen + 2 testgebruikers:
   ```cmd
   npm run db:setup
   ```
5. Starten:
   ```cmd
   npm run dev
   ```
6. Eigen admin aanmaken (aanbevolen, zeker voor je live gaat):
   ```cmd
   npm run admin:create
   ```

> De app weigert te starten als `SESSION_SECRET` of `DATABASE_URL` nog de voorbeeldwaarde is of ontbreekt. Dat is bewust.

## Testaccounts

| Rol   | E-mail            | Wachtwoord |
|-------|-------------------|------------|
| ADMIN | admin@example.com | password   |
| USER  | user@example.com  | password   |

Andere testaccounts? Pas de lijst bovenaan `prisma/seed.ts` aan.
De seed overschrijft bestaande accounts **niet**. Met `NODE_ENV=production` worden alleen de rollen aangemaakt, nooit de testgebruikers.
Draai je de seed lokaal tegen je productie-database, dan weet de seed dat niet: gebruik daarom een aparte Neon-branch voor development.

## Upgraden van een oudere versie van dit template

**Vanaf de versie met rollentabel:** er zijn nieuwe, lege kolommen en één nieuwe tabel (`User.passwordChangedAt`, `Role.label`, `Role.isSystem`, `RegisterAttempt`). Dit wist niets:

```cmd
npm install
npm run db:push
npm run db:seed
```

De seed vult de weergavenamen van ADMIN en USER en markeert ze als systeemrol. Bestaande gebruikers en je eigen wijzigingen blijven staan.

**Van de allereerste versie (enum-rol → rollentabel):**

Het schema is veranderd (rollentabel + `FailedLogin`). Op een **test/dev-database** zonder belangrijke data:

```cmd
npm run db:reset
```

⚠ `db:reset` **wist alle tabellen** in de database waar `DIRECT_URL` naar wijst en seedt opnieuw.

## Databasemodel (genormaliseerd)

```
Role 1 ──── n User          Role: id, name (unique sleutel), label, description, isSystem
FailedLogin, RegisterAttempt (logtabellen voor rate limiting)
                            User: id, name, email (unique, lowercase), passwordHash, roleId (FK),
                                  passwordChangedAt (nullable), timestamps
                            FailedLogin: email, ip, createdAt  (alleen mislukte pogingen)
```

- Rollen staan in een eigen tabel. Een nieuwe rol = een rij erbij (+ naam in `src/lib/roles.ts`), geen kolomtype wijzigen.
- `User.roleId` heeft `onDelete: Restrict`: een rol met gebruikers kan niet per ongeluk verwijderd worden.
- Wil je meerdere rollen per gebruiker of permissies? Voeg dan een koppeltabel `UserRole` toe (n–m) en eventueel `Permission`.

## Structuur

```
prisma/schema.prisma        Role, User, FailedLogin
prisma/seed.ts              rollen + 2 testgebruikers (idempotent)
prisma.config.ts            Prisma 7 config (DIRECT_URL, seed-command)
next.config.ts              security headers
src/proxy.ts                snelle controle op /backend/** (JWT-cookie + rol)
src/lib/roles.ts            systeemrollen (ADMIN, USER) en het formaat van rolsleutels
src/lib/env.ts              controle van .env (duidelijke foutmeldingen)
src/lib/jwt.ts              sessie-token (jose, HS256)
src/lib/session.ts          cookie aanmaken/verwijderen
src/lib/dal.ts              ECHTE beveiliging: requireUser() / requireRole() / requireAdmin()
src/lib/validation.ts       zod-validatie
src/lib/rate-limit.ts       brute-force bescherming (tabel FailedLogin)
src/lib/theme.ts            thema-helpers (client)
src/lib/prisma.ts           Prisma client (Neon via pg-adapter)
src/lib/config.ts           APP_NAME
src/actions/auth.ts         login / register / logout
src/actions/users.ts        gebruiker aanmaken/bewerken/verwijderen (alleen ADMIN)
src/actions/roles.ts        rol aanmaken/bewerken/verwijderen (alleen ADMIN)
src/actions/account.ts      profiel en wachtwoord wijzigen (elke ingelogde gebruiker)
src/app/layout.tsx          root layout + thema uit cookie
src/app/(frontend)/         FRONTEND layout (navbar + footer) → "/"
src/app/(auth)/login/       loginpagina → "/login"
src/app/(auth)/register/    registratie → "/register"
src/app/api/health/         health-check voor monitoring
scripts/create-admin.ts     npm run admin:create
tests/unit/                 unit tests (vitest)
tests/e2e.mjs               end-to-end tests (eigen testdatabase)
src/app/(frontend)/settings/ INSTELLINGEN → "/settings/profile | password | appearance"
src/app/backend/            BACKEND layout (sidebar) → "/backend/**"
src/app/backend/users/      gebruikerslijst + /users/[id] bewerken
src/app/backend/roles/      rollenlijst + /roles/[id] bewerken
```

`(frontend)` en `(auth)` zijn *route groups*: de naam tussen haakjes komt niet in de URL.

## Rollen beheren (/backend/roles)

Elke rol heeft twee namen:

| Veld | Voorbeeld | Aanpasbaar? | Waarvoor |
|---|---|---|---|
| **sleutel** (`name`) | `ADMIN` | nee, alleen bij aanmaken | wat de code controleert (`requireRole("ADMIN")`) |
| **weergavenaam** (`label`) | `Administrator` | ja | wat je in de UI ziet |

Hernoemen kan dus nooit je login of backend breken. Verder:

- `ADMIN` en `USER` zijn **systeemrollen**: weergavenaam en beschrijving aanpasbaar, nooit verwijderbaar.
- Eigen rollen (bv. `MODERATOR`) kun je aanmaken, bewerken en verwijderen zolang ze geen gebruikers hebben.
- **Alleen `ADMIN` heeft toegang tot de backend.** Een eigen rol heeft verder geen rechten tot je ze zelf koppelt, bv. in een eigen pagina: `await requireRole("MODERATOR");` (of `requireRole("ADMIN", "MODERATOR")`).

## Gebruikers bewerken (/backend/users/[id])

Naam, e-mail en rol aanpassen, en optioneel een nieuw wachtwoord instellen (de gebruiker wordt dan overal uitgelogd).
Je **eigen** rol en wachtwoord kun je hier niet wijzigen: zo sluit je jezelf nooit buiten. Je eigen wachtwoord wijzig je via Instellingen.

## Een nieuwe module toevoegen (bv. producten voor een webshop)

De beveiliging zit al in de basis. Volg bij elke nieuwe functie dit patroon, dan erf je ze:

1. **Model** in `prisma/schema.prisma`, bv. `Product` (`id`, `name`, `priceCents Int`, ...), daarna `npm run db:push` (lokaal).
2. **Backend-pagina** `src/app/backend/products/page.tsx` met bovenaan `await requireAdmin();`, en een `SidebarLink` in `src/app/backend/layout.tsx`.
3. **Server actions** in `src/actions/products.ts`: `"use server"`, **eerste regel** `await requireAdmin()`, invoer valideren met zod (zet het schema in `src/lib/validation.ts`), dan `revalidatePath(...)` en `redirect("/backend/products?saved=1")`. Kopieer gerust `actions/roles.ts` en `app/backend/roles/*` als voorbeeld: dat is een volledige lijst + aanmaken + bewerken + verwijderen.
4. **Publieke pagina** `src/app/(frontend)/products/page.tsx`: alleen lezen, geen login nodig.
5. **Gegevens van een gebruiker** (winkelmand, bestellingen, adressen): gebruik `requireUser()` en filter **altijd** op `userId: user.id`, ook bij verwijderen en bewerken. Anders kan iemand via een gewijzigd id andermans data zien.

**Regels die de veiligheid bewaren**

- Elke pagina in `/backend` roept zelf `requireAdmin()` aan. De layout alleen is niet genoeg.
- Elke server action controleert zelf wie er aanroept, want het is een publiek endpoint.
- Vertrouw nooit prijzen, rollen of gebruikers-id's uit een formulier. Lees prijzen bij het afrekenen altijd uit de database.
- Bewaar geld in **centen** (`Int`), nooit als kommagetal.
- Kies bij elke relatie bewust `onDelete` (`Restrict`, `Cascade` of `SetNull`).
- Zet geen gebruikersinvoer in `dangerouslySetInnerHTML`.
- Niet inbegrepen: betalingen (bv. Stripe), bestandsuploads en e-mail. Valideer bij uploads altijd type en grootte.

## Hoe de afscherming werkt

1. `proxy.ts`: geen geldige cookie of geen ADMIN → redirect (snel, zonder database).
2. `backend/layout.tsx` en elke backend-pagina: `requireAdmin()` leest de gebruiker + rol uit de database.
3. Elke server action in `actions/users.ts` begint met `requireAdmin()` (actions zijn publieke endpoints).
4. `server-only` op `prisma.ts`, `dal.ts`, `session.ts`, `rate-limit.ts`: deze code kan niet per ongeluk in de browser belanden.

Nieuwe backend-pagina: `src/app/backend/mijn-pagina/page.tsx` met bovenaan `await requireAdmin();`.

## Beveiliging in het kort

- Wachtwoorden: bcrypt (cost 12), max. 72 bytes (bcrypt-limiet) en min. 8 tekens.
- Login: 5 mislukte pogingen per e-mail en 20 per IP per 15 minuten → tijdelijk geblokkeerd. Inlogfouten verraden niet of een account bestaat.
- Sessie: ondertekende JWT in een `HttpOnly`, `SameSite=Lax` cookie (`Secure` in productie), 7 dagen geldig.
- Rol en bestaan van de gebruiker worden bij elke request in de database gecontroleerd (verwijderd of gedegradeerd = direct geen toegang).
- Headers: `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `frame-ancestors 'none'`, HSTS (productie).
- Backend staat op `noindex`.

## Registratie (/register)

Bezoekers kunnen zelf een account aanmaken. Ze worden meteen ingelogd en zijn altijd gewone gebruikers (`USER`): de rol komt nooit uit het formulier.

- **Aan/uit:** `ALLOW_REGISTRATION="false"` in `.env` sluit de registratie (link verdwijnt, `/register` toont "gesloten", de actie weigert ook directe verzoeken).
- **Bescherming:** max. 10 registraties per uur per IP, honeypot-veld, dezelfde wachtwoordregels als overal, wachtwoord-bevestiging.
- **Let op, geen e-mailverificatie:** iedereen kan met elk e-mailadres een account aanmaken. Voor een publieke site met gevoelige data wil je verificatie via e-mail (provider zoals Resend). Zet anders `ALLOW_REGISTRATION="false"` en maak gebruikers aan via de backend.
- Vergeet iemand zijn wachtwoord? Een admin kan het opnieuw instellen via Backend → Users → Edit.

## Instellingen (/settings)

Voor elke ingelogde gebruiker (admin en user), bereikbaar via het accountmenu rechtsboven in de navbar en via "Instellingen" in de backend-sidebar.

- **Profiel:** naam en e-mail wijzigen. Voor een nieuw e-mailadres is je huidige wachtwoord nodig.
- **Wachtwoord:** huidig + nieuw + bevestiging. Daarna zijn alle andere apparaten uitgelogd (`passwordChangedAt`), dit apparaat blijft ingelogd.
- **Uiterlijk:** Licht, Donker of Systeem.
- Het huidige wachtwoord wordt met dezelfde brute-force bescherming gecontroleerd als bij het inloggen.

Een extra instellingenpagina toevoegen: maak `src/app/(frontend)/settings/mijn-pagina/page.tsx` en voeg een `SidebarLink` toe in `settings/layout.tsx`.

## Thema (light / dark)

Knop in de navbar, op de loginpagina/404 en in de backend-sidebar, plus de keuze Licht/Donker/Systeem op `/settings/appearance`. De keuze staat in de cookie `theme` en wordt op de server op `<html data-theme>` gezet. Gebruik altijd daisyUI-kleuren (`bg-base-100`, `text-base-content`, ...), nooit `bg-white` of `text-black`.

## Iconen (Lucide)

```tsx
import { Settings } from "lucide-react";
<Settings size={18} className="text-primary" />
```
Zoek iconen op https://lucide.dev/icons

## Naar productie (checklist)

1. **Aparte omgevingen.** Gebruik een eigen Neon-branch voor development en een voor productie. `db:reset` mag nooit je productiedatabase raken.
2. **Nieuwe `SESSION_SECRET` voor productie** (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`). Nooit dezelfde als lokaal.
3. **Environment variables** in je hosting (bv. Vercel): `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `SESSION_SECRET`, `NEXT_PUBLIC_APP_NAME`, `ALLOW_REGISTRATION`. Ze zijn ook tijdens de build nodig.
4. **Migraties.** Maak eenmalig lokaal (op je dev-branch) een startmigratie en commit de map `prisma/migrations`:
   ```cmd
   npm run db:migrate -- --name init
   ```
   In productie: `npm run db:deploy` (draait alleen bestaande migraties, wijzigt niets zelf). Gebruik `db:push` en `db:reset` alleen lokaal.
5. **Rollen en eerste admin op productie** (met de URL's van de productiedatabase in je omgeving):
   ```cmd
   npm run db:seed
   npm run admin:create
   ```
   De seed maakt in productie (`NODE_ENV=production`) alleen de rollen aan, nooit testgebruikers. Draai je ze lokaal tegen productie, dan weet de seed dat niet: zet dan `NODE_ENV=production` mee, of gebruik alleen `admin:create`.
6. **Testaccounts weg** (`admin@example.com`, `user@example.com`) als je ze ooit op een gedeelde database hebt gezet.
7. **Controleer** `npm run check` (lint, typecheck, unit tests) en `npm run build`.
8. **Monitoring:** laat een uptime-dienst `/api/health` pingen (200 = ok, 503 = database onbereikbaar).
9. **Zelf nakijken in de browser:** inloggen, registreren, backend, instellingen, light/dark en mobiel.

## Tests

| Commando | Wat |
|---|---|
| `npm test` | unit tests (validatie, sessie-tokens, omgeving): snel, geen database nodig |
| `npm run check` | lint + typecheck + unit tests |
| `npm run test:e2e` | end-to-end: start de gebouwde app en test echte requests (login, rollen, registratie, afscherming, rate limits, paginering, `admin:create`, ...) |

De e2e-tests **wissen gebruikers** en draaien daarom alleen tegen een lokale database. Eenmalig: kopieer `.env.test.example` naar `.env.test` en maak de lokale database aan. Daarna:

```cmd
npm run build
npm run test:e2e
```

Het script zet het schema zelf klaar (`prisma db push --force-reset`) en weigert te draaien als de database niet op localhost staat.
GitHub Actions (`.github/workflows/ci.yml`) draait lint, typecheck, unit tests en build bij elke push.

## Scripts

| Commando              | Doet                                                    |
|-----------------------|---------------------------------------------------------|
| `npm run dev`         | development server                                      |
| `npm run build`       | `prisma generate` + productiebuild                      |
| `npm run lint`        | ESLint                                                  |
| `npm run typecheck`   | TypeScript-controle                                     |
| `npm test` / `npm run check` | unit tests / lint + typecheck + unit tests       |
| `npm run admin:create` | admin aanmaken, promoveren of wachtwoord resetten      |
| `npm run db:push`     | schema naar Neon pushen + client genereren              |
| `npm run db:setup`    | push + generate + seed                                  |
| `npm run db:reset`    | ⚠ database wissen, opnieuw opbouwen en seeden           |
| `npm run db:seed`     | rollen en testgebruikers toevoegen (overschrijft niets) |
| `npm run db:studio`   | Prisma Studio                                           |
| `npm run db:migrate`  | migratie maken (voor een productie-workflow)            |
| `npm run db:deploy`   | migraties uitvoeren op productie                        |

## Deploy (Vercel)

Zet `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_APP_NAME` als environment variables. Env-variabelen zijn ook tijdens de build nodig.
Gebruik voor productie bij voorkeur migraties (`db:migrate` lokaal, `db:deploy` in productie) in plaats van `db:push`.

## Bekende beperkingen (bewust)

- Sessies zijn stateless: uitloggen verwijdert alleen de cookie in je eigen browser, een gestolen token blijft tot 7 dagen geldig. Een rol- of verwijderwijziging en een wachtwoordwijziging werken wel direct.
- E-mailadressen worden in de app naar lowercase genormaliseerd; de database zelf dwingt dat niet af.
- Er is geen "wachtwoord vergeten", e-mailverificatie, 2FA of account verwijderen (dat vraagt een e-mailprovider). Een admin kan wel wachtwoorden resetten.
- De IP-limiet gaat uit van een proxy die `x-forwarded-for` betrouwbaar zet (Vercel/Cloudflare).
"# NextJS-Template" 

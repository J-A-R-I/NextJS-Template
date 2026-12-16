import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Voor uptime-monitors en je hosting: 200 = app + database werken, 503 = database onbereikbaar.
// Bewust geen details in het antwoord.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

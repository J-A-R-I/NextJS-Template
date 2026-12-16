import { cookies } from "next/headers";
import type { ThemePreference } from "@/lib/theme";
import { ThemeSelect } from "./ThemeSelect";

export const metadata = { title: "Uiterlijk" };

export default async function AppearancePage() {
  const stored = (await cookies()).get("theme")?.value;
  const initial: ThemePreference = stored === "light" || stored === "dark" ? stored : "system";

  return (
    <div className="card bg-base-100 shadow-sm">
      <div className="card-body gap-4">
        <div>
          <h2 className="card-title">Uiterlijk</h2>
          <p className="text-sm text-base-content/60">
            Kies je thema. Dit geldt voor de hele site, ook in de backend.
          </p>
        </div>
        <ThemeSelect initial={initial} />
      </div>
    </div>
  );
}

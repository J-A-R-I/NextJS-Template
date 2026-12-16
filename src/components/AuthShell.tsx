import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

// Gedeelde kaart voor login en registratie: themaknop rechtsboven, formulier in het midden.
export function AuthShell({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="card bg-base-100 w-full max-w-sm shadow-xl">
        {children}
        <div className="px-8 pb-6 text-center text-sm">
          {footer}
          <div className="mt-2">
            <Link href="/" className="link link-hover">
              ← Terug naar de site
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

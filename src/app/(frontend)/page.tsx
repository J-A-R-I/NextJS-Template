import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="hero py-24">
      <div className="hero-content text-center">
        <div className="max-w-xl">
          <h1 className="text-5xl font-bold">Next.js starter template</h1>
          <p className="py-6">
            Next.js + Tailwind + daisyUI + Prisma + Neon, met een frontend-layout (<code>/</code>) en een
            beveiligde backend-layout (<code>/backend</code>).
          </p>
          {user ? (
            <p className="mb-4">
              Ingelogd als <strong>{user.name}</strong> <span className="badge badge-neutral">{user.role}</span>
            </p>
          ) : null}
          <div className="flex justify-center gap-2">
            {user?.role === "ADMIN" ? (
              <Link href="/backend" className="btn btn-primary">
                Naar de backend
              </Link>
            ) : !user ? (
              <Link href="/login" className="btn btn-primary">
                Inloggen
              </Link>
            ) : null}
            <a href="https://nextjs.org/docs" target="_blank" rel="noreferrer" className="btn btn-outline">
              Next.js docs
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

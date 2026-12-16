import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="text-center">
        <p className="text-7xl font-extrabold text-primary">404</p>
        <h1 className="mt-4 text-2xl font-bold">Pagina niet gevonden</h1>
        <p className="mt-2 text-base-content/60">Deze pagina bestaat niet of is verplaatst.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Terug naar home
        </Link>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="text-center">
        <p className="text-7xl font-extrabold text-error">Oeps</p>
        <h1 className="mt-4 text-2xl font-bold">Er ging iets mis</h1>
        <p className="mt-2 text-base-content/60">Probeer het opnieuw. Blijft het fout gaan, probeer het later nog eens.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={reset} className="btn btn-primary">
            Opnieuw proberen
          </button>
          <Link href="/" className="btn btn-ghost">
            Naar home
          </Link>
        </div>
      </div>
    </div>
  );
}

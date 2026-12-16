"use client";

// Vangnet voor fouten in de root layout zelf. Moet een eigen <html> en <body> renderen
// en kan geen daisyUI-thema gebruiken, dus simpele inline stijl.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="nl">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 16 }}>
          <h1>Er ging iets mis</h1>
          <p>Probeer het opnieuw.</p>
          <button onClick={reset} style={{ padding: "8px 16px", cursor: "pointer" }}>
            Opnieuw proberen
          </button>
        </div>
      </body>
    </html>
  );
}

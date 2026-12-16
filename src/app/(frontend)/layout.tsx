import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

// FRONTEND LAYOUT: geldt voor alle pagina's in de map (frontend)
// De map-naam tussen haakjes komt NIET in de URL: (frontend)/page.tsx = "/"
export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

import { APP_NAME } from "@/lib/config";

export function Footer() {
  return (
    <footer className="footer footer-center bg-base-100 text-base-content p-4 border-t border-base-300">
      <p>© {new Date().getFullYear()} {APP_NAME} — gebouwd met Next.js, Prisma en Neon</p>
    </footer>
  );
}

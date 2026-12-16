import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";
import { isRegistrationEnabled } from "@/lib/env";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Inloggen", robots: { index: false } };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/backend" : "/");

  return (
    <AuthShell
      footer={
        isRegistrationEnabled() ? (
          <p>
            Nog geen account?{" "}
            <Link href="/register" className="link link-primary">
              Registreren
            </Link>
          </p>
        ) : null
      }
    >
      <LoginForm />
    </AuthShell>
  );
}

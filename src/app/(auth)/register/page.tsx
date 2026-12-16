import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";
import { isRegistrationEnabled } from "@/lib/env";
import { AuthShell } from "@/components/AuthShell";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Registreren" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/backend" : "/");

  const footer = (
    <p>
      Heb je al een account?{" "}
      <Link href="/login" className="link link-primary">
        Inloggen
      </Link>
    </p>
  );

  if (!isRegistrationEnabled()) {
    return (
      <AuthShell footer={footer}>
        <div className="card-body">
          <h1 className="card-title">Registreren</h1>
          <div role="status" className="alert alert-info alert-soft">
            Registreren is momenteel gesloten.
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell footer={footer}>
      <RegisterForm />
    </AuthShell>
  );
}

"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileState } from "@/actions/account";

export function ProfileForm({ name, email, role }: { name: string; email: string; role: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, undefined);

  return (
    <form action={action} className="card bg-base-100 shadow-sm">
      <div className="card-body gap-4">
        <div>
          <h2 className="card-title">Profiel</h2>
          <p className="text-sm text-base-content/60">Pas je naam en e-mailadres aan.</p>
        </div>

        {state?.error && (
          <div role="alert" className="alert alert-error alert-soft">
            {state.error}
          </div>
        )}
        {state?.success && (
          <div role="status" className="alert alert-success alert-soft">
            {state.success}
          </div>
        )}

        <label className="form-control w-full">
          <span className="label-text mb-1">Naam</span>
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={state?.values?.name ?? name}
            className="input input-bordered w-full"
          />
        </label>

        <label className="form-control w-full">
          <span className="label-text mb-1">E-mail</span>
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            defaultValue={state?.values?.email ?? email}
            className="input input-bordered w-full"
          />
        </label>

        <label className="form-control w-full">
          <span className="label-text mb-1">Huidig wachtwoord</span>
          <input
            name="currentPassword"
            type="password"
            maxLength={1024}
            autoComplete="current-password"
            className="input input-bordered w-full"
          />
          <span className="mt-1 text-xs text-base-content/60">Alleen nodig als je je e-mailadres wijzigt.</span>
        </label>

        <div className="flex items-center justify-between">
          <span className="badge badge-ghost">Rol: {role}</span>
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? <span className="loading loading-spinner" /> : "Opslaan"}
          </button>
        </div>
      </div>
    </form>
  );
}

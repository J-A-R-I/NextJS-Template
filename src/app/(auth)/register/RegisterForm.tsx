"use client";

import { useActionState } from "react";
import { register, type RegisterState } from "@/actions/auth";

export function RegisterForm() {
  const [state, action, pending] = useActionState<RegisterState, FormData>(register, undefined);

  return (
    <form action={action} className="card-body gap-3">
      <h1 className="card-title">Account aanmaken</h1>

      {state?.error && (
        <div role="alert" className="alert alert-error alert-soft">
          <span>{state.error}</span>
        </div>
      )}

      <label className="form-control w-full">
        <span className="label-text mb-1">Naam</span>
        <input
          name="name"
          required
          maxLength={100}
          autoComplete="name"
          defaultValue={state?.values?.name}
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
          defaultValue={state?.values?.email}
          className="input input-bordered w-full"
        />
      </label>

      <label className="form-control w-full">
        <span className="label-text mb-1">Wachtwoord</span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="input input-bordered w-full"
        />
        <span className="mt-1 text-xs text-base-content/60">Minstens 8 tekens.</span>
      </label>

      <label className="form-control w-full">
        <span className="label-text mb-1">Bevestig wachtwoord</span>
        <input
          name="confirmPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="input input-bordered w-full"
        />
      </label>

      {/* Honeypot: verborgen voor mensen, bots vullen het in */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Laat dit veld leeg
          <input name="contact_me_by_fax_only" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary mt-2">
        {pending ? <span className="loading loading-spinner" /> : "Registreren"}
      </button>
    </form>
  );
}

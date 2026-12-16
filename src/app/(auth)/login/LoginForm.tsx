"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, undefined);

  return (
    <form action={action} className="card-body gap-3">
      <h1 className="card-title">Inloggen</h1>

      {state?.error && (
        <div role="alert" className="alert alert-error alert-soft">
          <span>{state.error}</span>
        </div>
      )}

      <label className="form-control w-full">
        <span className="label-text mb-1">E-mail</span>
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          defaultValue={state?.email}
          className="input input-bordered w-full"
        />
      </label>

      <label className="form-control w-full">
        <span className="label-text mb-1">Wachtwoord</span>
        <input
          name="password"
          type="password"
          required
          maxLength={1024}
          autoComplete="current-password"
          className="input input-bordered w-full"
        />
      </label>

      <button type="submit" disabled={pending} className="btn btn-primary mt-2">
        {pending ? <span className="loading loading-spinner" /> : "Inloggen"}
      </button>

      {process.env.NODE_ENV !== "production" && (
        <div className="text-xs opacity-60 mt-2">
          Testaccounts (na seed): admin@example.com / password — user@example.com / password
        </div>
      )}
    </form>
  );
}

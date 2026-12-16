"use client";

import { useActionState } from "react";
import { changePassword, type PasswordState } from "@/actions/account";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, undefined);

  return (
    <form action={action} className="card bg-base-100 shadow-sm">
      <div className="card-body gap-4">
        <div>
          <h2 className="card-title">Wachtwoord wijzigen</h2>
          <p className="text-sm text-base-content/60">
            Na het wijzigen word je op alle andere apparaten uitgelogd.
          </p>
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
          <span className="label-text mb-1">Huidig wachtwoord</span>
          <input
            name="currentPassword"
            type="password"
            required
            maxLength={1024}
            autoComplete="current-password"
            className="input input-bordered w-full"
          />
        </label>

        <label className="form-control w-full">
          <span className="label-text mb-1">Nieuw wachtwoord</span>
          <input
            name="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="input input-bordered w-full"
          />
          <span className="mt-1 text-xs text-base-content/60">Minstens 8 tekens.</span>
        </label>

        <label className="form-control w-full">
          <span className="label-text mb-1">Bevestig nieuw wachtwoord</span>
          <input
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="input input-bordered w-full"
          />
        </label>

        <div className="flex justify-end">
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? <span className="loading loading-spinner" /> : "Wachtwoord wijzigen"}
          </button>
        </div>
      </div>
    </form>
  );
}

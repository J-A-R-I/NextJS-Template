"use client";

import { useActionState } from "react";
import { createUser, type UserFormState } from "@/actions/users";
import { DEFAULT_ROLE } from "@/lib/roles";

export function CreateUserForm({ roles }: { roles: { name: string; label: string }[] }) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(createUser, undefined);

  return (
    <form action={action} className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">Nieuwe gebruiker</h2>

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

        <input
          name="name"
          placeholder="Naam"
          required
          maxLength={100}
          defaultValue={state?.values?.name}
          className="input input-bordered w-full"
        />
        <input
          name="email"
          type="email"
          placeholder="E-mail"
          required
          maxLength={254}
          autoComplete="off"
          defaultValue={state?.values?.email}
          className="input input-bordered w-full"
        />
        <input
          name="password"
          type="password"
          placeholder="Wachtwoord (min. 8 tekens)"
          minLength={8}
          required
          autoComplete="new-password"
          className="input input-bordered w-full"
        />
        <select
          name="role"
          defaultValue={state?.values?.role ?? DEFAULT_ROLE}
          className="select select-bordered w-full"
        >
          {roles.map((r) => (
            <option key={r.name} value={r.name}>
              {r.label} ({r.name})
            </option>
          ))}
        </select>

        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? <span className="loading loading-spinner" /> : "Aanmaken"}
        </button>
      </div>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updateUser, type UserFormState } from "@/actions/users";

type Props = {
  user: { id: string; name: string; email: string; role: string };
  roles: { name: string; label: string }[];
  isSelf: boolean;
};

export function EditUserForm({ user, roles, isSelf }: Props) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(updateUser, undefined);

  return (
    <form action={action} className="card bg-base-100 shadow-sm">
      <input type="hidden" name="id" value={user.id} />
      <div className="card-body gap-4">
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
            defaultValue={state?.values?.name ?? user.name}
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
            autoComplete="off"
            defaultValue={state?.values?.email ?? user.email}
            className="input input-bordered w-full"
          />
        </label>

        <label className="form-control w-full">
          <span className="label-text mb-1">Rol</span>
          <select
            name="role"
            defaultValue={state?.values?.role ?? user.role}
            disabled={isSelf}
            className="select select-bordered w-full"
          >
            {roles.map((r) => (
              <option key={r.name} value={r.name}>
                {r.label} ({r.name})
              </option>
            ))}
          </select>
          {isSelf && <span className="mt-1 text-xs text-base-content/60">Je kunt je eigen rol niet wijzigen.</span>}
        </label>

        {isSelf ? (
          <p className="text-sm text-base-content/60">
            Je eigen wachtwoord wijzig je via{" "}
            <Link href="/settings/password" className="link link-primary">
              Instellingen
            </Link>
            .
          </p>
        ) : (
          <label className="form-control w-full">
            <span className="label-text mb-1">Nieuw wachtwoord</span>
            <input
              name="password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              placeholder="Laat leeg om niet te wijzigen"
              className="input input-bordered w-full"
            />
            <span className="mt-1 text-xs text-base-content/60">
              Een nieuw wachtwoord logt de gebruiker overal uit.
            </span>
          </label>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? <span className="loading loading-spinner" /> : "Opslaan"}
          </button>
        </div>
      </div>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { createRole, type RoleFormState } from "@/actions/roles";

export function CreateRoleForm() {
  const [state, action, pending] = useActionState<RoleFormState, FormData>(createRole, undefined);

  return (
    <form action={action} className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">Nieuwe rol</h2>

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
          <input
            name="label"
            placeholder="Weergavenaam (bv. Moderator)"
            required
            maxLength={50}
            defaultValue={state?.values?.label}
            className="input input-bordered w-full"
          />
        </label>
        <label className="form-control w-full">
          <input
            name="name"
            placeholder="Sleutel (bv. MODERATOR)"
            required
            maxLength={30}
            autoComplete="off"
            defaultValue={state?.values?.name}
            className="input input-bordered w-full font-mono uppercase"
          />
          <span className="mt-1 text-xs text-base-content/60">
            Hoofdletters, cijfers of _. Dit kun je later niet meer wijzigen.
          </span>
        </label>
        <textarea
          name="description"
          placeholder="Beschrijving (optioneel)"
          maxLength={200}
          rows={2}
          defaultValue={state?.values?.description}
          className="textarea textarea-bordered w-full"
        />

        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? <span className="loading loading-spinner" /> : "Aanmaken"}
        </button>
      </div>
    </form>
  );
}

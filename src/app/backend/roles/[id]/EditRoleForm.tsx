"use client";

import { useActionState } from "react";
import { updateRole, type RoleFormState } from "@/actions/roles";

type Props = {
  role: { id: number; name: string; label: string; description: string; isSystem: boolean; users: number };
};

export function EditRoleForm({ role }: Props) {
  const [state, action, pending] = useActionState<RoleFormState, FormData>(updateRole, undefined);

  return (
    <form action={action} className="card bg-base-100 shadow-sm">
      <input type="hidden" name="id" value={role.id} />
      <div className="card-body gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-base-content/60">Sleutel:</span>
          <span className="badge badge-ghost font-mono">{role.name}</span>
          {role.isSystem && <span className="badge badge-outline">systeem</span>}
          <span className="badge badge-ghost">{role.users} gebruiker(s)</span>
        </div>
        <p className="text-xs text-base-content/60">
          De sleutel gebruikt de code om rechten te controleren en kan niet gewijzigd worden. De weergavenaam en
          beschrijving pas je vrij aan.
        </p>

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
          <span className="label-text mb-1">Weergavenaam</span>
          <input
            name="label"
            required
            maxLength={50}
            defaultValue={state?.values?.label ?? role.label}
            className="input input-bordered w-full"
          />
        </label>

        <label className="form-control w-full">
          <span className="label-text mb-1">Beschrijving</span>
          <textarea
            name="description"
            maxLength={200}
            rows={3}
            defaultValue={state?.values?.description ?? role.description}
            className="textarea textarea-bordered w-full"
          />
        </label>

        <div className="flex justify-end">
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? <span className="loading loading-spinner" /> : "Opslaan"}
          </button>
        </div>
      </div>
    </form>
  );
}

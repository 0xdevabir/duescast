"use client";

import { useActionState } from "react";
import { TextField } from "@/components/fields";
import type { FormState } from "@/lib/form";

type Props = { action: (state: FormState, data: FormData) => Promise<FormState>; button: string; newPassword?: boolean };

export function AuthForm({ action, button, newPassword }: Props) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="mt-8 grid max-w-md gap-5" noValidate>
      {state.message ? <p role="alert" className="note note-short">{state.message}</p> : null}
      <TextField label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      <TextField
        label="Password" name="password" type="password" required
        autoComplete={newPassword ? "new-password" : "current-password"}
        hint={newPassword ? "At least 12 characters. A few unrelated words work well." : undefined}
        error={state.errors?.password}
      />
      <button className="btn btn-main justify-self-start" disabled={pending}>{pending ? "One moment" : button}</button>
    </form>
  );
}

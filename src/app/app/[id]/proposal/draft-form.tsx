"use client";

import { useState } from "react";
import { TextArea, TextField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { useForm } from "@/components/use-form";
import type { FormState } from "@/lib/form";

export function DraftForm({ action, title, message }: { action: (state: FormState, data: FormData) => Promise<FormState>; title: string; message: string }) {
  const { state, pending, form } = useForm(action);
  const [length, setLength] = useState(message.length);
  return (
    <form {...form} className="mt-7 grid max-w-2xl gap-6">
      <TextField label="Title" name="title" defaultValue={title} maxLength={120} autoComplete="off" error={state.errors?.title} />
      <TextArea
        label="Message from the board (optional)" name="message" rows={8} maxLength={3000} defaultValue={message} onChange={(e) => setLength(e.target.value.length)}
        hint={`Why the board proposes this, and how and when owners vote. Plain text, ${(3000 - length).toLocaleString("en-US")} characters left.`} error={state.errors?.message}
      />
      <FormStatus state={state} pending={pending} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button className="btn btn-main" name="then" value="preview" disabled={pending}>Save and preview</button>
        <button className="btn-text" name="then" value="stay" disabled={pending}>Save draft</button>
      </div>
    </form>
  );
}

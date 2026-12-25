"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { FormState } from "@/lib/form";

/**
 * Sends a form to a server action without React's automatic reset, which would clear controlled
 * fields after an error. Without JavaScript the plain `action` still works.
 * After an error the first field that needs fixing gets the focus.
 */
export function useForm(action: (state: FormState, data: FormData) => Promise<FormState>) {
  const [state, submit, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.errors) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => submit(data));
  };
  return { state, pending, form: { ref, action: submit, onSubmit, noValidate: true } };
}

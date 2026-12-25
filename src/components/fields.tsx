import type { ComponentProps, ReactNode } from "react";

type Base = { label: ReactNode; name: string; hint?: ReactNode; error?: string; className?: string };

const describedBy = (id: string, hint: unknown, error: unknown) =>
  [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;

function Wrap({ id, label, hint, error, className = "", children }: Omit<Base, "name"> & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {hint ? <p id={`${id}-hint`} className="hint mt-0.5">{hint}</p> : null}
      <div className="mt-1.5">{children}</div>
      {error ? <p id={`${id}-error`} className="error mt-1.5">{error}</p> : null}
    </div>
  );
}

export function TextField({ label, hint, error, className, prefix, suffix, ...input }: Base & { suffix?: string; prefix?: string } & Omit<ComponentProps<"input">, "prefix">) {
  const id = input.id ?? input.name;
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        {prefix ? <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft">{prefix}</span> : null}
        <input
          {...input}
          id={id}
          className={`input ${prefix ? "pl-7" : ""} ${suffix ? "pr-9" : ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
        />
        {suffix ? <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-soft">{suffix}</span> : null}
      </div>
    </Wrap>
  );
}

export const MoneyField = (p: Base & Omit<ComponentProps<"input">, "prefix">) => (
  <TextField inputMode="decimal" autoComplete="off" prefix="$" {...p} />
);
export const PercentField = (p: Base & Omit<ComponentProps<"input">, "prefix">) => (
  <TextField inputMode="decimal" autoComplete="off" suffix="%" {...p} />
);

export function SelectField({ label, hint, error, className, children, ...select }: Base & ComponentProps<"select">) {
  const id = select.id ?? select.name;
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={className}>
      {/* The key makes a returned form show the submitted choice again. */}
      <select {...select} key={String(select.defaultValue)} id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)}>
        {children}
      </select>
    </Wrap>
  );
}

export function TextArea({ label, hint, error, className, ...area }: Base & ComponentProps<"textarea">) {
  const id = area.id ?? area.name;
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={className}>
      <textarea {...area} id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} />
    </Wrap>
  );
}

export function CheckField({ label, hint, className = "", ...input }: { label: ReactNode; hint?: ReactNode; className?: string } & ComponentProps<"input">) {
  const id = input.id ?? input.name!;
  return (
    <div className={className}>
      <label htmlFor={id} className="flex min-h-11 items-start gap-3 py-2 leading-snug">
        <input {...input} type="checkbox" id={id} className="check" aria-describedby={hint ? `${id}-hint` : undefined} />
        <span className="font-semibold text-sm pt-px">{label}</span>
      </label>
      {hint ? <p id={`${id}-hint`} className="hint pl-[2.125rem] -mt-1">{hint}</p> : null}
    </div>
  );
}

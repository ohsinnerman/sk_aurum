"use client";

import { Check } from "lucide-react";
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

/** Floating-label, underline-only fields (DESIGN.md text-input): ink-500 underline, animated gold-700 focus underline. */

interface BaseProps {
  label: string;
  error?: string | undefined;
  hint?: string;
  className?: string;
}

const control =
  "peer block w-full border-0 border-b border-ink-500 bg-transparent px-0 pt-6 pb-2 font-sans text-base text-ink-900 outline-offset-4 placeholder-transparent rounded-none";

const labelBase =
  "pointer-events-none absolute left-0 top-4 origin-left text-base text-ink-500 transition-transform duration-hover ease-out-expo " +
  "peer-focus:-translate-y-3.5 peer-focus:scale-[0.78] peer-[:not(:placeholder-shown)]:-translate-y-3.5 peer-[:not(:placeholder-shown)]:scale-[0.78]";

function Underline() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-gold-700 transition-transform duration-[400ms] ease-out-expo peer-focus:scale-x-100"
    />
  );
}

export function FieldMessage({
  id,
  error,
  hint,
}: {
  id: string;
  error: string | undefined;
  hint: string | undefined;
}) {
  if (error) {
    return (
      <p id={id} className="mt-2 flex items-start gap-2 text-sm text-ink-900">
        <span aria-hidden="true" className="mt-1.5 block size-1.5 shrink-0 rotate-45 bg-gold-700" />
        <span>
          <span className="sr-only">Error: </span>
          {error}
        </span>
      </p>
    );
  }
  return hint ? (
    <p id={id} className="mt-2 text-sm text-ink-500">
      {hint}
    </p>
  ) : null;
}

const describedBy = (id: string, error?: string, hint?: string) =>
  error || hint ? `${id}-msg` : undefined;

type TextFieldProps = BaseProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "id">;

export const TextField = forwardRef<HTMLInputElement, TextFieldProps & { id: string }>(
  function TextField({ id, label, error, hint, className, required, ...rest }, ref) {
    return (
      <div className={cn("relative", className)}>
        <div className="relative">
          <input
            ref={ref}
            id={id}
            placeholder=" "
            required={required}
            aria-required={required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, error, hint)}
            className={control}
            {...rest}
          />
          <label htmlFor={id} className={labelBase}>
            {label}
            {required ? <span aria-hidden="true"> *</span> : null}
          </label>
          <Underline />
        </div>
        <FieldMessage id={`${id}-msg`} error={error} hint={hint} />
      </div>
    );
  },
);

type AreaProps = BaseProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className" | "id">;

export const TextAreaField = forwardRef<HTMLTextAreaElement, AreaProps & { id: string }>(
  function TextAreaField({ id, label, error, hint, className, required, ...rest }, ref) {
    return (
      <div className={cn("relative", className)}>
        <div className="relative">
          <textarea
            ref={ref}
            id={id}
            placeholder=" "
            rows={4}
            required={required}
            aria-required={required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, error, hint)}
            className={cn(control, "min-h-32 resize-y")}
            {...rest}
          />
          <label htmlFor={id} className={labelBase}>
            {label}
            {required ? <span aria-hidden="true"> *</span> : null}
          </label>
          <Underline />
        </div>
        <FieldMessage id={`${id}-msg`} error={error} hint={hint} />
      </div>
    );
  },
);

type SelectProps = BaseProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className" | "id"> & { children: ReactNode };

/** A select always shows its label raised, since there is no empty state to detect. */
export const SelectField = forwardRef<HTMLSelectElement, SelectProps & { id: string }>(
  function SelectField({ id, label, error, hint, className, children, ...rest }, ref) {
    return (
      <div className={cn("relative", className)}>
        <div className="relative">
          <select
            ref={ref}
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, error, hint)}
            className={cn(control, "cursor-pointer appearance-none pr-8")}
            {...rest}
          >
            {children}
          </select>
          <label
            htmlFor={id}
            className="pointer-events-none absolute top-4 left-0 origin-left -translate-y-3.5 scale-[0.78] text-base text-ink-500"
          >
            {label}
          </label>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1 bottom-4 size-2 rotate-45 border-r border-b border-ink-900"
          />
          <Underline />
        </div>
        <FieldMessage id={`${id}-msg`} error={error} hint={hint} />
      </div>
    );
  },
);

type CheckProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "id"> & {
  id: string;
  label: ReactNode;
  className?: string;
};

export const CheckboxField = forwardRef<HTMLInputElement, CheckProps>(function CheckboxField(
  { id, label, className, ...rest },
  ref,
) {
  return (
    <label
      htmlFor={id}
      className={cn("flex min-h-11 cursor-pointer items-start gap-3 py-2", className)}
    >
      <span className="relative mt-0.5 inline-flex size-5 shrink-0">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          className="peer size-5 cursor-pointer appearance-none rounded-sm border border-ink-500 bg-paper-50 transition-colors duration-hover checked:border-gold-700 checked:bg-gold-500"
          {...rest}
        />
        <Check
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-auto size-3.5 text-ink-900 opacity-0 peer-checked:opacity-100"
          strokeWidth={2}
        />
      </span>
      <span className="text-sm text-ink-900">{label}</span>
    </label>
  );
});

/** Honeypot: present in the DOM for bots, invisible and unreachable for people and assistive tech. */
export const Honeypot = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Honeypot(props, ref) {
    return (
      <div
        aria-hidden="true"
        data-honeypot=""
        className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
      >
        <input ref={ref} type="text" tabIndex={-1} autoComplete="off" defaultValue="" {...props} />
      </div>
    );
  },
);

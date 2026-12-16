"use client";

/** Small admin UI kit: calm light theme, tokens only, 44px targets, visible focus (global :focus-visible). */
import { AlertCircle, Loader2, X } from "lucide-react";
import { createPortal } from "react-dom";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

/* ---------------- buttons ---------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-5 py-2 font-sans text-sm font-semibold tracking-wide transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border border-gold-500 bg-gold-500 text-ink-900 hover:bg-gold-400",
  secondary: "border border-ink-900 bg-paper-50 text-ink-900 hover:bg-gold-300/40",
  ghost: "border border-transparent text-ink-900 hover:bg-paper-100",
  danger: "border border-ink-900 bg-paper-50 text-ink-900 hover:border-gold-700 hover:bg-paper-100",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", loading, disabled, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonBase, buttonVariants[variant], className)}
      {...rest}
    >
      {loading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
});

export function IconButton({
  label,
  className,
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-transparent text-ink-900 transition-colors duration-fast hover:border-hairline-strong hover:bg-paper-100 disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ---------------- form fields ---------------- */

const controlClass =
  "block min-h-11 w-full rounded-sm border border-ink-500 bg-paper-50 px-3 py-2 font-sans text-base text-ink-900 placeholder:text-ink-500 aria-[invalid=true]:border-gold-800 aria-[invalid=true]:bg-paper-100 disabled:bg-paper-100 disabled:text-ink-500";

interface FieldShellProps {
  label: string;
  hint?: ReactNode;
  error?: string | null | undefined;
  required?: boolean;
  className?: string;
}

function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  className,
  children,
}: FieldShellProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-ink-900">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-gold-800">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-sm text-gold-800"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint: unknown, error: unknown): string | undefined {
  const ids = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return ids || undefined;
}

export const TextField = forwardRef<
  HTMLInputElement,
  FieldShellProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className">
>(function TextField({ label, hint, error, required, className, id: idProp, ...rest }, ref) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <input
        ref={ref}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={controlClass}
        {...rest}
      />
    </FieldShell>
  );
});

export const TextAreaField = forwardRef<
  HTMLTextAreaElement,
  FieldShellProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">
>(function TextAreaField({ label, hint, error, required, className, id: idProp, ...rest }, ref) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <textarea
        ref={ref}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(controlClass, "min-h-28 leading-relaxed")}
        {...rest}
      />
    </FieldShell>
  );
});

export function SelectField({
  label,
  hint,
  error,
  required,
  className,
  id: idProp,
  children,
  ...rest
}: FieldShellProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, "className">) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <select
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={controlClass}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
}

/** A labelled on/off switch (a native checkbox, so it works with keyboards and screen readers). */
export function Switch({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink-900 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
      >
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-6 w-11 shrink-0 rounded-full border border-ink-500 bg-paper-50 transition-colors duration-fast peer-checked:border-gold-600 peer-checked:bg-gold-500 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-700 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-gold-800 after:transition-transform after:duration-fast peer-checked:after:translate-x-5"
        />
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/* ---------------- layout bits ---------------- */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
      <div className="min-w-0">
        <h1
          data-admin-heading
          tabIndex={-1}
          className="font-display text-4xl leading-tight text-ink-900"
        >
          {title}
        </h1>
        {description ? <p className="mt-2 max-w-prose text-ink-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

export function Card({
  className,
  children,
  as: Tag = "section",
  ...rest
}: {
  className?: string;
  children: ReactNode;
  as?: "section" | "div" | "article";
} & Omit<React.HTMLAttributes<HTMLElement>, "className" | "children">) {
  return (
    <Tag
      className={cn("rounded-sm border border-paper-200 bg-paper-50 p-5 sm:p-6", className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "gold" | "alert";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        tone === "neutral" && "border-hairline-strong bg-paper-50 text-ink-900",
        tone === "gold" && "border-gold-600 bg-gold-300/40 text-gold-800",
        tone === "alert" && "border-ink-900 bg-paper-100 text-ink-900",
      )}
    >
      {children}
    </span>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  role,
}: {
  tone?: "info" | "warning" | "error";
  title?: string;
  children: ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <div
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn(
        "rounded-sm border border-l-[3px] p-4 text-sm",
        tone === "info" && "border-hairline border-l-gold-500 bg-paper-50",
        tone === "warning" && "border-gold-600/40 border-l-gold-700 bg-paper-100",
        tone === "error" && "border-ink-900/30 border-l-ink-900 bg-paper-100",
      )}
    >
      {title ? <p className="font-semibold text-ink-900">{title}</p> : null}
      <div className={cn("text-ink-900", title && "mt-1")}>{children}</div>
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 py-8 text-ink-500">
      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
      {label}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-sm border border-dashed border-hairline-strong bg-paper-100 px-4 py-8 text-center text-ink-500">
      {children}
    </p>
  );
}

/** Standard loading / error / content switch for a query result. */
export function QueryState({
  isLoading,
  error,
  onRetry,
  children,
}: {
  isLoading: boolean;
  error: unknown;
  onRetry?: () => void;
  children: ReactNode;
}) {
  if (isLoading) return <Spinner />;
  if (error) {
    return (
      <Notice tone="error" title="Could not load this">
        <p>{error instanceof Error ? error.message : "Something went wrong."}</p>
        {onRetry ? (
          <Button className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </Notice>
    );
  }
  return <>{children}</>;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-500" aria-live="polite">
        Page {page} of {pages}. {total} in total.
      </p>
      <div className="flex gap-2">
        <Button disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

/** Responsive, scrollable table wrapper. */
export function TableWrap({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      // A scrollable region must be reachable by keyboard so wide tables can be scrolled without a mouse.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="overflow-x-auto rounded-sm border border-paper-200 bg-paper-50"
    >
      {children}
    </div>
  );
}

export const th =
  "whitespace-nowrap border-b border-hairline-strong bg-paper-100 px-4 py-3 text-left text-xs font-semibold tracking-wider text-ink-500 uppercase";
export const td = "border-b border-hairline px-4 py-3 align-top text-sm text-ink-900";

/* ---------------- dialog (focus-trapped) ---------------- */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = false,
  dismissable = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Slide-over panel on the right instead of a centred modal. */
  side?: boolean;
  dismissable?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    returnTo.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const first =
      panel?.querySelector<HTMLElement>("[data-autofocus]") ??
      panel?.querySelector<HTMLElement>(FOCUSABLE) ??
      panel;
    first?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      returnTo.current?.focus?.();
    };
  }, [open]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Nested dialogs: keep the parent's key handling out of this one.
      if (e.key === "Escape" || e.key === "Tab") e.stopPropagation();
      if (e.key === "Escape" && dismissable) {
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const nodes = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (n) => !n.hasAttribute("disabled") && n.getAttribute("aria-hidden") !== "true",
      );
      if (nodes.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const firstNode = nodes[0]!;
      const lastNode = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === firstNode || active === panel)) {
        e.preventDefault();
        lastNode.focus();
      } else if (!e.shiftKey && active === lastNode) {
        e.preventDefault();
        firstNode.focus();
      }
    },
    [dismissable, onClose],
  );

  if (!open) return null;
  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[90] flex bg-paper-50/80 backdrop-blur-sm p-0",
        side ? "justify-end" : "items-center justify-center p-4",
      )}
      role="presentation"
      onMouseDown={(e) => {
        if (dismissable && e.target === e.currentTarget) onClose();
      }}
    >
      {/* The panel handles Tab and Escape for the focus trap. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={cn(
          "flex max-h-full flex-col overflow-hidden border border-paper-200 bg-paper-50 shadow-[0_20px_60px_-20px_rgb(10_10_10/0.35)]",
          side ? "h-full w-full max-w-xl" : "w-full max-w-lg rounded-sm",
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-2xl leading-tight text-ink-900">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-sm text-ink-500">
                {description}
              </p>
            ) : null}
          </div>
          {dismissable ? (
            <IconButton label="Close dialog" onClick={onClose} className="-mt-1 -mr-2">
              <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </IconButton>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap justify-end gap-3 border-t border-hairline px-5 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
  busy,
  children,
  confirmDisabled,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
  children?: ReactNode;
  confirmDisabled?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button data-autofocus onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={confirmDisabled} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}

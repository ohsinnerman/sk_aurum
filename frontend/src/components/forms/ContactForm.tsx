"use client";

import { useHydrated } from "@/hooks/useHydrated";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { GoldButton } from "@/components/ui/GoldButton";
import { useToast } from "@/components/ui/Toast";
import { submitEnquiry } from "@/lib/api-client";
import { enquirySchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { CheckboxField, Honeypot, SelectField, TextAreaField, TextField } from "./fields";
import { FormStatus, FormSuccess, joinLabels } from "./FormParts";
import { blankToUndefined, schemaResolver } from "./resolver";

interface FormValues {
  name: string;
  email: string;
  phone: string;
  categorySlug: string;
  message: string;
  consentAck: boolean;
  website: string;
}

const LABELS: Record<string, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  categorySlug: "Category",
  message: "Message",
};

const empty: FormValues = {
  name: "",
  email: "",
  phone: "",
  categorySlug: "",
  message: "",
  consentAck: false,
  website: "",
};

type Status =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success" }
  | { kind: "error"; message: string };

interface ContactFormProps {
  categories: readonly { slug: string; name: string }[];
  className?: string;
}

/**
 * The online enquiry form (brief 2.5, option 4). Floating labels on underline-only fields, inline errors tied to the
 * fields with aria-describedby plus an aria-live summary, a hidden honeypot and a `startedAt` stamp for the API's
 * anti-spam, and calm success and error states. The category can be preselected with `?category=slug`.
 */
export function ContactForm({ categories, className }: ContactFormProps) {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const requested = params?.get("category") ?? "";
  const preselect = categories.some((c) => c.slug === requested) ? requested : "";
  const { toast } = useToast();
  // Stamped once when the form is created (the API rejects submissions that arrive implausibly fast).
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const resolver = useMemo(
    () =>
      schemaResolver<FormValues>(enquirySchema, (v) => ({
        name: v.name,
        email: v.email,
        phone: blankToUndefined(v.phone),
        categorySlug: blankToUndefined(v.categorySlug),
        message: v.message,
        consentAck: v.consentAck,
        website: v.website,
        startedAt: 0, // validation only needs a non-negative integer; the real stamp is sent on submit
      })),
    [],
  );

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, submitCount },
  } = useForm<FormValues>({ resolver, defaultValues: { ...empty, categorySlug: preselect } });

  // `?category=` can change while mounted (client navigation).
  useEffect(() => {
    if (preselect) setValue("categorySlug", preselect);
  }, [preselect, setValue]);

  const submitting = status.kind === "submitting";

  const onSubmit = handleSubmit(async (values) => {
    setStatus({ kind: "submitting" });
    const result = await submitEnquiry({
      name: values.name.trim(),
      email: values.email.trim(),
      ...(blankToUndefined(values.phone)
        ? { phone: blankToUndefined(values.phone) as string }
        : {}),
      ...(blankToUndefined(values.categorySlug)
        ? { categorySlug: blankToUndefined(values.categorySlug) as string }
        : {}),
      message: values.message.trim(),
      consentAck: values.consentAck,
      website: "",
      startedAt,
    });
    if (result.status === "ok") {
      setStatus({ kind: "success" });
      toast({ title: "Enquiry sent", description: "Thank you. We have received your message." });
      return;
    }
    let message = result.message;
    if (result.status === "validation") {
      let mapped = 0;
      for (const [field, text] of Object.entries(result.fieldErrors)) {
        if (field in empty && field !== "website") {
          setError(field as keyof FormValues, { type: "server", message: text });
          mapped++;
        }
      }
      if (mapped > 0) message = "Please check the highlighted fields and try again.";
    } else if (result.status === "rate_limited" && result.retryAfterSeconds) {
      message = `${result.message} You can try again in about ${result.retryAfterSeconds} seconds.`;
    }
    setStatus({ kind: "error", message });
    toast({ title: "Could not send your enquiry", description: message });
  });

  const errorLabels = Object.keys(errors).map((k) => LABELS[k] ?? "Form");
  const summary =
    submitCount > 0 && errorLabels.length > 0
      ? `Please fix ${errorLabels.length === 1 ? "this field" : "these fields"}: ${joinLabels(errorLabels)}.`
      : "";
  const statusMessage = status.kind === "error" ? status.message : summary;

  if (status.kind === "success") {
    return (
      <FormSuccess
        title="Thank you. Your enquiry is on its way."
        message="We have received it and will reply by email or phone. If it is urgent, call or message us on WhatsApp."
        againLabel="Send another enquiry"
        onAgain={() => {
          reset({ ...empty, categorySlug: preselect });
          setStartedAt(Date.now());
          setStatus({ kind: "idle" });
        }}
      />
    );
  }

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      noValidate
      aria-label="Enquiry form"
      className={cn("relative grid gap-x-10 gap-y-8 md:grid-cols-2", className)}
    >
      <TextField
        id="enquiry-name"
        label="Name"
        required
        autoComplete="name"
        error={errors.name?.message}
        {...register("name")}
      />
      <TextField
        id="enquiry-email"
        label="Email"
        type="email"
        required
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        id="enquiry-phone"
        label="Phone (optional)"
        type="tel"
        autoComplete="tel"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <SelectField
        id="enquiry-category"
        label="Category (optional)"
        error={errors.categorySlug?.message}
        {...register("categorySlug")}
      >
        <option value="">Not sure yet</option>
        {categories.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </SelectField>
      <TextAreaField
        id="enquiry-message"
        label="Message"
        required
        className="md:col-span-2"
        error={errors.message?.message}
        {...register("message")}
      />
      <CheckboxField
        id="enquiry-consent"
        className="md:col-span-2"
        label="Email me an acknowledgement that you received this."
        {...register("consentAck")}
      />
      <Honeypot {...register("website")} />
      <div className="flex flex-col gap-4 md:col-span-2">
        <FormStatus id="enquiry-status" message={statusMessage} />
        <div>
          <GoldButton
            type="submit"
            arrow
            disabled={submitting || !hydrated}
            aria-describedby="enquiry-status"
          >
            {submitting ? "Sending" : "Send enquiry"}
          </GoldButton>
        </div>
      </div>
    </form>
  );
}

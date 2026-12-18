"use client";

import { useHydrated } from "@/hooks/useHydrated";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { GoldButton } from "@/components/ui/GoldButton";
import { useToast } from "@/components/ui/Toast";
import { submitCareerInterest } from "@/lib/api-client";
import { careerInterestSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Honeypot, TextAreaField, TextField } from "./fields";
import { FormStatus, FormSuccess, joinLabels } from "./FormParts";
import { blankToUndefined, schemaResolver } from "./resolver";

interface FormValues {
  name: string;
  email: string;
  roleInterest: string;
  message: string;
  resumeUrl: string;
  website: string;
}

const LABELS: Record<string, string> = {
  name: "Name",
  email: "Email",
  roleInterest: "Role you are interested in",
  message: "Message",
  resumeUrl: "Resume link",
};

const empty: FormValues = {
  name: "",
  email: "",
  roleInterest: "",
  message: "",
  resumeUrl: "",
  website: "",
};

type Status =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success" }
  | { kind: "error"; message: string };

export interface InterestOpening {
  id: string;
  title: string;
}

/**
 * Careers interest form: same field style and behaviour as the enquiry form. Choosing "Express interest" on an
 * opening preselects it (sends `openingId` and fills the role).
 */
export function CareersInterestForm({
  opening,
  className,
}: {
  opening?: InterestOpening | null;
  className?: string;
}) {
  const hydrated = useHydrated();
  const { toast } = useToast();
  // Stamped once when the form is created (the API rejects submissions that arrive implausibly fast).
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const resolver = useMemo(
    () =>
      schemaResolver<FormValues>(careerInterestSchema, (v) => ({
        name: v.name,
        email: v.email,
        roleInterest: v.roleInterest,
        message: v.message,
        resumeUrl: blankToUndefined(v.resumeUrl),
        openingId: opening?.id,
        website: v.website,
        startedAt: 0, // validation only needs a non-negative integer; the real stamp is sent on submit
      })),
    [opening?.id],
  );

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, submitCount },
  } = useForm<FormValues>({ resolver, defaultValues: empty });

  useEffect(() => {
    if (opening) setValue("roleInterest", opening.title, { shouldValidate: submitCount > 0 });
  }, [opening, setValue, submitCount]);

  const submitting = status.kind === "submitting";

  const onSubmit = handleSubmit(async (values) => {
    setStatus({ kind: "submitting" });
    const resume = blankToUndefined(values.resumeUrl);
    const result = await submitCareerInterest({
      name: values.name.trim(),
      email: values.email.trim(),
      roleInterest: values.roleInterest.trim(),
      message: values.message.trim(),
      ...(resume ? { resumeUrl: resume } : {}),
      ...(opening ? { openingId: opening.id } : {}),
      website: "",
      startedAt,
    });
    if (result.status === "ok") {
      setStatus({ kind: "success" });
      toast({ title: "Thank you", description: "We have received your interest." });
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
    toast({ title: "Could not send your details", description: message });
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
        title="Thank you. We have your details."
        message="We will keep them in mind as roles are announced. You are welcome to send another note."
        againLabel="Send another note"
        onAgain={() => {
          reset(empty);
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
      aria-label="Careers interest form"
      className={cn("relative grid gap-x-10 gap-y-8 md:grid-cols-2", className)}
    >
      <TextField
        id="interest-name"
        label="Name"
        required
        autoComplete="name"
        error={errors.name?.message}
        {...register("name")}
      />
      <TextField
        id="interest-email"
        label="Email"
        type="email"
        required
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        id="interest-role"
        label="Role you are interested in"
        required
        className="md:col-span-2"
        error={errors.roleInterest?.message}
        {...register("roleInterest")}
      />
      <TextAreaField
        id="interest-message"
        label="Message"
        required
        className="md:col-span-2"
        error={errors.message?.message}
        {...register("message")}
      />
      <TextField
        id="interest-resume"
        label="Resume link (optional, https)"
        type="url"
        inputMode="url"
        className="md:col-span-2"
        error={errors.resumeUrl?.message}
        {...register("resumeUrl")}
      />
      <Honeypot {...register("website")} />
      <div className="flex flex-col gap-4 md:col-span-2">
        <FormStatus id="interest-status" message={statusMessage} />
        <div>
          <GoldButton
            type="submit"
            arrow
            disabled={submitting || !hydrated}
            aria-describedby="interest-status"
          >
            {submitting ? "Sending" : "Send my interest"}
          </GoldButton>
        </div>
      </div>
    </form>
  );
}

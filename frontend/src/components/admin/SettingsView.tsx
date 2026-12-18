"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { AdminApiError, errorMessage } from "@/lib/admin/api";
import { useSaveSettings, useSettings } from "@/lib/admin/hooks";
import type { AdminSettings } from "@/lib/admin/types";
import { OwnerOnly } from "./OwnerOnly";
import { Button, Card, Notice, PageHeader, QueryState, Switch, TextField } from "./ui";

type Form = Omit<AdminSettings, "brandName">;
const SOCIALS = ["instagram", "facebook", "youtube", "linkedin", "x"] as const;
const SOCIAL_LABEL: Record<(typeof SOCIALS)[number], string> = {
  instagram: "Instagram URL",
  facebook: "Facebook URL",
  youtube: "YouTube URL",
  linkedin: "LinkedIn URL",
  x: "X URL",
};

function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateSettings(f: Form): Record<string, string> {
  const e: Record<string, string> = {};
  if (f.phone.trim() === "") e.phone = "Enter a phone number.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address.";
  if (!/^\d{8,15}$/.test(f.whatsappNumber.trim())) {
    e.whatsappNumber =
      "Digits only, with the country code and no plus sign, for example 919876543210.";
  }
  for (const k of SOCIALS) {
    const v = f.social[k].trim();
    if (v !== "" && !isHttpUrl(v))
      e[`social.${k}`] = "Enter a full web address starting with https://";
  }
  if (f.companySuffix.length > 40) e.companySuffix = "Keep it under 40 characters.";
  return e;
}

function SettingsForm({ initial }: { initial: AdminSettings }) {
  const save = useSaveSettings();
  const { toast } = useToast();
  const [form, setForm] = useState<Form>(() => {
    const { brandName, ...rest } = initial;
    void brandName;
    return rest;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = validateSettings(form);
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    try {
      await save.mutateAsync({
        ...form,
        phone: form.phone.trim(),
        email: form.email.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        companySuffix: form.companySuffix.trim(),
        social: Object.fromEntries(
          SOCIALS.map((k) => [k, form.social[k].trim()]),
        ) as Form["social"],
      });
      toast({ title: "Settings saved", description: "Press Publish to show them on the website." });
    } catch (err) {
      if (err instanceof AdminApiError && Object.keys(err.fieldErrors).length)
        setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-8">
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <Card aria-labelledby="set-contact" className="space-y-4">
        <h2 id="set-contact" className="font-display text-2xl text-ink-900">
          Contact details
        </h2>
        <TextField
          label="Phone number"
          type="tel"
          value={form.phone}
          error={errors.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <TextField
          label="Contact email"
          type="email"
          value={form.email}
          error={errors.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <TextField
          label="WhatsApp number"
          inputMode="numeric"
          value={form.whatsappNumber}
          error={errors.whatsappNumber}
          hint="Digits only, with the country code, for example 919876543210."
          onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
        />
      </Card>

      <Card aria-labelledby="set-social" className="space-y-4">
        <h2 id="set-social" className="font-display text-2xl text-ink-900">
          Social links
        </h2>
        <p className="text-sm text-ink-500">
          Leave a field empty to hide that link on the website.
        </p>
        {SOCIALS.map((k) => (
          <TextField
            key={k}
            label={SOCIAL_LABEL[k]}
            type="url"
            inputMode="url"
            value={form.social[k]}
            error={errors[`social.${k}`]}
            onChange={(e) => setForm({ ...form, social: { ...form.social, [k]: e.target.value } })}
          />
        ))}
      </Card>

      <Card aria-labelledby="set-company" className="space-y-4">
        <h2 id="set-company" className="font-display text-2xl text-ink-900">
          Company and analytics
        </h2>
        <TextField
          label="Company suffix"
          value={form.companySuffix}
          maxLength={40}
          error={errors.companySuffix}
          hint="Leave empty until incorporation is complete."
          onChange={(e) => setForm({ ...form, companySuffix: e.target.value })}
        />
        <Switch
          label="Analytics enabled"
          checked={form.analyticsEnabled}
          onChange={(v) => setForm({ ...form, analyticsEnabled: v })}
          hint="Visitors are still asked for consent before anything is measured."
        />
      </Card>

      <Button type="submit" variant="primary" loading={save.isPending}>
        Save settings
      </Button>
    </form>
  );
}

export function SettingsView() {
  const settings = useSettings();
  return (
    <OwnerOnly title="Settings">
      <PageHeader
        title="Settings"
        description="Contact details, social links and site-wide switches."
      />
      <QueryState
        isLoading={settings.isPending}
        error={settings.error}
        onRetry={() => settings.refetch()}
      >
        {settings.data ? (
          <SettingsForm key={settings.dataUpdatedAt} initial={settings.data} />
        ) : null}
      </QueryState>
    </OwnerOnly>
  );
}

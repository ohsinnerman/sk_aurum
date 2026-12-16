import type { ContentKind, StepValue } from "./types";

/** Admin metadata for each content key. Limits mirror backend/src/modules/content/content.keys.ts. */
export interface ContentKeyMeta {
  key: string;
  label: string;
  group: string;
  kind: ContentKind;
  /** Max characters (text, markdown) or per list item / step body. */
  max: number;
  /** list: max items; steps: max steps. */
  maxItems?: number;
  /** steps: max title length. */
  titleMax?: number;
  hint?: string;
}

export const CONTENT_GROUPS = [
  "Home",
  "About",
  "Vision & Mission",
  "Why Choose",
  "Future Plans",
  "Founder",
  "Careers",
  "Privacy",
] as const;

export const CONTENT_META: ContentKeyMeta[] = [
  { key: "home.hero.eyebrow", label: "Hero eyebrow", group: "Home", kind: "text", max: 80 },
  { key: "home.hero.headline", label: "Hero headline", group: "Home", kind: "text", max: 160 },
  { key: "home.hero.tagline", label: "Hero tagline", group: "Home", kind: "text", max: 200 },
  {
    key: "home.marquee",
    label: "Scrolling words",
    group: "Home",
    kind: "list",
    max: 60,
    maxItems: 12,
  },
  { key: "closing.headline", label: "Closing headline", group: "Home", kind: "text", max: 160 },
  { key: "about.body", label: "About text", group: "About", kind: "markdown", max: 5000 },
  { key: "vision", label: "Vision", group: "Vision & Mission", kind: "markdown", max: 2000 },
  { key: "mission", label: "Mission", group: "Vision & Mission", kind: "markdown", max: 2000 },
  {
    key: "whyChoose.items",
    label: "Reasons to choose us",
    group: "Why Choose",
    kind: "list",
    max: 160,
    maxItems: 10,
  },
  {
    key: "futurePlans.body",
    label: "Future plans text",
    group: "Future Plans",
    kind: "markdown",
    max: 3000,
  },
  {
    key: "futurePlans.steps",
    label: "Future plans steps",
    group: "Future Plans",
    kind: "steps",
    max: 300,
    titleMax: 100,
    maxItems: 8,
  },
  { key: "founder.bio", label: "Founder bio", group: "Founder", kind: "markdown", max: 3000 },
  { key: "careers.intro", label: "Careers intro", group: "Careers", kind: "markdown", max: 2000 },
  {
    key: "careers.emptyState",
    label: "No openings message",
    group: "Careers",
    kind: "text",
    max: 300,
  },
  { key: "privacy.body", label: "Privacy policy", group: "Privacy", kind: "markdown", max: 50_000 },
  {
    key: "privacy.updatedAt",
    label: "Privacy policy last updated",
    group: "Privacy",
    kind: "date",
    max: 30,
    hint: "Format: YYYY-MM-DD",
  },
];

export const LEGAL_REVIEW_NOTE =
  "Draft only. To be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023.";

export function metaFor(key: string): ContentKeyMeta | undefined {
  return CONTENT_META.find((m) => m.key === key);
}

export function isPrivacyKey(key: string): boolean {
  return key.startsWith("privacy.");
}

/** The editable draft for each kind. Lists and steps are arrays; everything else a string. */
export type DraftValue = string | string[] | StepValue[];

export function toDraft(kind: ContentKind, value: unknown): DraftValue {
  if (kind === "list") return Array.isArray(value) ? value.map((v) => String(v)) : [];
  if (kind === "steps") {
    return Array.isArray(value)
      ? value.map((v) => {
          const o = (v ?? {}) as Partial<StepValue>;
          return { title: String(o.title ?? ""), body: String(o.body ?? "") };
        })
      : [];
  }
  return typeof value === "string" ? value : "";
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z)?$/;

/** Returns a list of problems (empty when valid). Messages are plain sentences for the form. */
export function validateDraft(meta: ContentKeyMeta, draft: DraftValue): string[] {
  const problems: string[] = [];
  switch (meta.kind) {
    case "text":
    case "markdown": {
      const v = typeof draft === "string" ? draft : "";
      if (v.trim() === "") problems.push("This cannot be empty.");
      if (v.length > meta.max)
        problems.push(`Keep it under ${meta.max} characters (now ${v.length}).`);
      break;
    }
    case "date": {
      const v = typeof draft === "string" ? draft.trim() : "";
      if (!ISO_DATE.test(v) || Number.isNaN(Date.parse(v))) {
        problems.push("Use a real date in the form YYYY-MM-DD, for example 2026-12-16.");
      }
      break;
    }
    case "list": {
      const list = Array.isArray(draft) ? (draft as string[]) : [];
      if (list.length === 0) problems.push("Add at least one entry.");
      if (meta.maxItems && list.length > meta.maxItems) {
        problems.push(`No more than ${meta.maxItems} entries.`);
      }
      list.forEach((v, i) => {
        if (v.trim() === "") problems.push(`Entry ${i + 1} is empty.`);
        else if (v.length > meta.max)
          problems.push(`Entry ${i + 1} is over ${meta.max} characters.`);
      });
      break;
    }
    case "steps": {
      const steps = Array.isArray(draft) ? (draft as StepValue[]) : [];
      if (steps.length === 0) problems.push("Add at least one step.");
      if (meta.maxItems && steps.length > meta.maxItems) {
        problems.push(`No more than ${meta.maxItems} steps.`);
      }
      steps.forEach((s, i) => {
        if (typeof s !== "object") return;
        if (s.title.trim() === "") problems.push(`Step ${i + 1} needs a title.`);
        else if (s.title.length > (meta.titleMax ?? 100)) {
          problems.push(`Step ${i + 1} title is over ${meta.titleMax ?? 100} characters.`);
        }
        if (s.body.trim() === "") problems.push(`Step ${i + 1} needs a description.`);
        else if (s.body.length > meta.max) {
          problems.push(`Step ${i + 1} description is over ${meta.max} characters.`);
        }
      });
      break;
    }
  }
  return problems;
}

/** The value sent to the API (trimmed). */
export function fromDraft(kind: ContentKind, draft: DraftValue): unknown {
  if (kind === "list") return (draft as string[]).map((v) => v.trim());
  if (kind === "steps") {
    return (draft as StepValue[]).map((s) => ({ title: s.title.trim(), body: s.body.trim() }));
  }
  return (draft as string).trim();
}

export function sameDraft(a: DraftValue, b: DraftValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

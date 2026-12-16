/** Types for the admin API (backend/openapi.json, `/api/v1/admin/*`). */
import type { IconKey } from "@/lib/types";

export type Role = "OWNER" | "EDITOR";

export interface AdminUser {
  id: string;
  email: string;
  role: Role;
}

export interface Paged<T> {
  items: T[];
  meta: { page: number; pageSize: number; total: number };
}

export type ContentKind = "text" | "markdown" | "list" | "steps" | "date";

export interface StepValue {
  title: string;
  body: string;
}

export interface ContentBlock {
  key: string;
  kind: ContentKind;
  value: unknown;
  updatedBy: string | null;
  updatedAt: string;
}

export interface AdminMedia {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  blurDataUrl: string | null;
  mimeType: string;
  bytes: number;
  variants: { width: number; height: number; url: string }[];
  createdAt: string;
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconKey: IconKey;
  sortOrder: number;
  isPublished: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  itemCount: number;
  media: AdminMedia[];
  createdAt: string;
  updatedAt: string;
}

export interface CategoryInput {
  name: string;
  description: string;
  iconKey: IconKey;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
}

export interface AdminItem {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  description: string;
  isPublished: boolean;
  sortOrder: number;
  media: AdminMedia[];
  createdAt: string;
  updatedAt: string;
}

export type EnquiryStatus = "NEW" | "READ" | "REPLIED" | "ARCHIVED";

export interface AdminEnquiry {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  categoryId: string | null;
  categoryName: string | null;
  message: string;
  source: "FORM" | "WHATSAPP_CLICK";
  status: EnquiryStatus;
  consentAck: boolean;
  emailFailed: boolean;
  emailAttempts: number;
  createdAt: string;
}

export interface AdminOpening {
  id: string;
  title: string;
  location: string;
  type: string;
  description: string;
  isActive: boolean;
  interestCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OpeningInput {
  title: string;
  location: string;
  type: string;
  description: string;
  isActive: boolean;
}

export interface AdminInterest {
  id: string;
  openingId: string | null;
  openingTitle: string | null;
  name: string;
  email: string;
  roleInterest: string;
  message: string;
  resumeUrl: string | null;
  createdAt: string;
}

export interface AdminSettings {
  brandName: "SK AURUM";
  companySuffix: string;
  phone: string;
  email: string;
  whatsappNumber: string;
  social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string };
  analyticsEnabled: boolean;
}

export interface ManagedUser {
  id: string;
  email: string;
  role: Role;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  diff: unknown;
  createdAt: string;
}

export interface PublishResult {
  publishedAt: string;
  revalidated: boolean;
  error?: string;
}

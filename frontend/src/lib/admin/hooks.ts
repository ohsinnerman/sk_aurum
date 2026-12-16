"use client";

/** TanStack Query hooks, one group per admin resource. Mutations invalidate the matching query keys. */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { adminRequest, apiData, apiList } from "./api";
import { prepareImage } from "./image-prep";
import type {
  AdminCategory,
  AdminEnquiry,
  AdminInterest,
  AdminItem,
  AdminMedia,
  AdminOpening,
  AdminSettings,
  AdminUser,
  AuditEntry,
  CategoryInput,
  ContentBlock,
  EnquiryStatus,
  ManagedUser,
  OpeningInput,
  PublishResult,
} from "./types";

export const keys = {
  me: ["admin", "me"] as const,
  published: ["admin", "published-at"] as const,
  content: ["admin", "content"] as const,
  categories: ["admin", "categories"] as const,
  items: ["admin", "items"] as const,
  media: ["admin", "media"] as const,
  enquiries: ["admin", "enquiries"] as const,
  openings: ["admin", "openings"] as const,
  interests: ["admin", "interests"] as const,
  settings: ["admin", "settings"] as const,
  users: ["admin", "users"] as const,
  audit: ["admin", "audit"] as const,
};

function useInvalidate() {
  const qc = useQueryClient();
  return (...list: QueryKey[]) =>
    Promise.all(list.map((queryKey) => qc.invalidateQueries({ queryKey })));
}

/* ---------------- session ---------------- */

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => apiData<AdminUser>("/admin/me"),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** Last published time comes from the public `/content` response. */
export function usePublishedAt() {
  return useQuery({
    queryKey: keys.published,
    queryFn: async () => {
      const json = await adminRequest<{ data: { publishedAt: string | null } }>("/content");
      return json.data.publishedAt;
    },
  });
}

export function usePublish() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: () => apiData<PublishResult>("/admin/publish", { method: "POST" }),
    onSuccess: () => invalidate(keys.published),
  });
}

/* ---------------- content ---------------- */

export function useContentBlocks() {
  return useQuery({
    queryKey: keys.content,
    queryFn: () => apiData<ContentBlock[]>("/admin/content"),
  });
}

export function useSaveContent() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { key: string; value: unknown }) =>
      apiData<ContentBlock>(`/admin/content/${encodeURIComponent(v.key)}`, {
        method: "PUT",
        body: { value: v.value },
      }),
    onSuccess: () => invalidate(keys.content),
  });
}

/* ---------------- categories ---------------- */

export function useCategories() {
  return useQuery({
    queryKey: keys.categories,
    queryFn: async () => (await apiList<AdminCategory>("/admin/categories")).items,
  });
}

export function useCreateCategory() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: CategoryInput) =>
      apiData<AdminCategory>("/admin/categories", { method: "POST", body }),
    onSuccess: () => invalidate(keys.categories),
  });
}

export function useUpdateCategory() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; body: Partial<CategoryInput> }) =>
      apiData<AdminCategory>(`/admin/categories/${v.id}`, { method: "PATCH", body: v.body }),
    onSuccess: () => invalidate(keys.categories),
  });
}

export function useDeleteCategory() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiData(`/admin/categories/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.categories, keys.items),
  });
}

export function useReorderCategories() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiData("/admin/categories/order", { method: "PUT", body: { ids } }),
    onSettled: () => invalidate(keys.categories),
  });
}

export function useReorderGallery(kind: "categories" | "items") {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; ids: string[] }) =>
      apiData(`/admin/${kind}/${v.id}/media/order`, { method: "PUT", body: { ids: v.ids } }),
    onSettled: () => invalidate(keys.categories, keys.items, keys.media),
  });
}

/* ---------------- items ---------------- */

export function useItems(categoryId: string | null) {
  return useQuery({
    queryKey: [...keys.items, categoryId],
    enabled: categoryId !== null,
    queryFn: async () =>
      (await apiList<AdminItem>("/admin/items", { categoryId, pageSize: 100 })).items,
  });
}

export interface ItemInput {
  name: string;
  description: string;
  isPublished?: boolean;
}

export function useCreateItem() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: ItemInput & { categoryId: string }) =>
      apiData<AdminItem>("/admin/items", { method: "POST", body }),
    onSuccess: () => invalidate(keys.items, keys.categories),
  });
}

export function useUpdateItem() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; body: Partial<ItemInput> }) =>
      apiData<AdminItem>(`/admin/items/${v.id}`, { method: "PATCH", body: v.body }),
    onSuccess: () => invalidate(keys.items),
  });
}

export function useSetItemPublished() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; published: boolean }) =>
      apiData<AdminItem>(`/admin/items/${v.id}/${v.published ? "publish" : "unpublish"}`, {
        method: "POST",
      }),
    onSuccess: () => invalidate(keys.items),
  });
}

export function useDeleteItem() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiData(`/admin/items/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.items, keys.categories, keys.media),
  });
}

export function useReorderItems() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { categoryId: string; ids: string[] }) =>
      apiData("/admin/items/order", { method: "PUT", body: v }),
    onSettled: () => invalidate(keys.items),
  });
}

/* ---------------- media ---------------- */

export function useMediaList(page: number, filter: { categoryId?: string; itemId?: string } = {}) {
  return useQuery({
    queryKey: [...keys.media, page, filter],
    placeholderData: keepPreviousData,
    queryFn: () => apiList<AdminMedia>("/admin/media", { page, pageSize: 24, ...filter }),
  });
}

export interface UploadInput {
  file: File;
  alt: string;
  categoryId?: string;
  itemId?: string;
}

export function useUploadMedia() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (v: UploadInput) => {
      // Rotate, shrink to 2400 px and re-encode in the browser (the Workers API stores images as sent).
      const file = await prepareImage(v.file);
      const form = new FormData();
      // Text fields first so a streaming server sees them before the file part.
      form.append("alt", v.alt);
      if (v.categoryId) form.append("categoryId", v.categoryId);
      if (v.itemId) form.append("itemId", v.itemId);
      form.append("file", file, file.name);
      return apiData<AdminMedia>("/admin/media", { method: "POST", body: form });
    },
    onSuccess: () => invalidate(keys.media, keys.categories, keys.items),
  });
}

export function useUpdateMediaAlt() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; alt: string }) =>
      apiData<AdminMedia>(`/admin/media/${v.id}`, { method: "PATCH", body: { alt: v.alt } }),
    onSuccess: () => invalidate(keys.media, keys.categories, keys.items),
  });
}

export function useDeleteMedia() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiData(`/admin/media/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.media, keys.categories, keys.items),
  });
}

/* ---------------- enquiries ---------------- */

export interface EnquiryQuery {
  page: number;
  status?: EnquiryStatus | "";
  q?: string;
}

export function useEnquiries(query: EnquiryQuery) {
  return useQuery({
    queryKey: [...keys.enquiries, query],
    placeholderData: keepPreviousData,
    queryFn: () =>
      apiList<AdminEnquiry>("/admin/enquiries", {
        page: query.page,
        pageSize: 20,
        status: query.status,
        q: query.q,
      }),
  });
}

export function useSetEnquiryStatus() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; status: EnquiryStatus }) =>
      apiData<AdminEnquiry>(`/admin/enquiries/${v.id}`, {
        method: "PATCH",
        body: { status: v.status },
      }),
    onSuccess: () => invalidate(keys.enquiries),
  });
}

export function useRetryEmails() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: () =>
      apiData<{ attempted: number; succeeded: number; failed: number }>(
        "/admin/enquiries/retry-email",
        { method: "POST" },
      ),
    onSuccess: () => invalidate(keys.enquiries),
  });
}

export function useDeleteByEmail() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (email: string) =>
      apiData<{ enquiriesDeleted: number; careerInterestsDeleted: number }>(
        "/admin/enquiries/by-email",
        { method: "DELETE", body: { email } },
      ),
    onSuccess: () => invalidate(keys.enquiries, keys.interests),
  });
}

/* ---------------- careers ---------------- */

export function useOpenings() {
  return useQuery({
    queryKey: keys.openings,
    queryFn: async () =>
      (await apiList<AdminOpening>("/admin/careers/openings", { pageSize: 100 })).items,
  });
}

export function useCreateOpening() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: OpeningInput) =>
      apiData<AdminOpening>("/admin/careers/openings", { method: "POST", body }),
    onSuccess: () => invalidate(keys.openings),
  });
}

export function useUpdateOpening() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; body: Partial<OpeningInput> }) =>
      apiData<AdminOpening>(`/admin/careers/openings/${v.id}`, { method: "PATCH", body: v.body }),
    onSuccess: () => invalidate(keys.openings),
  });
}

export function useDeleteOpening() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiData(`/admin/careers/openings/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.openings, keys.interests),
  });
}

export function useInterests(page: number) {
  return useQuery({
    queryKey: [...keys.interests, page],
    placeholderData: keepPreviousData,
    queryFn: () => apiList<AdminInterest>("/admin/careers/interests", { page, pageSize: 20 }),
  });
}

/* ---------------- settings, users, audit ---------------- */

export function useSettings() {
  return useQuery({
    queryKey: keys.settings,
    queryFn: () => apiData<AdminSettings>("/admin/settings"),
  });
}

export function useSaveSettings() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: Omit<AdminSettings, "brandName">) =>
      apiData<AdminSettings>("/admin/settings", { method: "PUT", body }),
    onSuccess: () => invalidate(keys.settings),
  });
}

export function useUsers() {
  return useQuery({
    queryKey: keys.users,
    queryFn: async () => (await apiList<ManagedUser>("/admin/users", { pageSize: 100 })).items,
  });
}

export function useCreateUser() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      apiData<ManagedUser>("/admin/users", { method: "POST", body }),
    onSuccess: () => invalidate(keys.users),
  });
}

export function useDeleteUser() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiData(`/admin/users/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.users),
  });
}

export function useAudit(page: number) {
  return useQuery({
    queryKey: [...keys.audit, page],
    placeholderData: keepPreviousData,
    queryFn: () => apiList<AuditEntry>("/admin/audit", { page, pageSize: 25 }),
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: () => adminRequest("/admin/auth/logout", { method: "POST", skipRefresh: true }),
  });
}

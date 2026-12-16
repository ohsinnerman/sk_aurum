import type { Prisma } from "../../generated/prisma/client.js";
import { conflict, notFound, validationError } from "../../lib/errors.js";
import { diffFields } from "../../lib/diff.js";
import { slugify } from "../../lib/ids.js";
import { isUniqueViolation } from "../../lib/prisma-errors.js";
import { assertSameIds } from "../../lib/reorder.js";
import { sanitizeText } from "../../lib/sanitize.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import { toAdminMedia, toPublicMedia } from "../media/media.mapper.js";
import type { MediaPurger } from "../media/media.purge.js";
import type { CategoriesRepository } from "./categories.repository.js";
import { ICON_KEYS } from "./categories.schemas.js";

type CategoryWithMedia = NonNullable<Awaited<ReturnType<CategoriesRepository["findById"]>>>;
type SummaryRow = Awaited<ReturnType<CategoriesRepository["listPublished"]>>[number];
type DetailRow = NonNullable<Awaited<ReturnType<CategoriesRepository["findPublishedBySlug"]>>>;

const iconKeyOf = (value: string) => {
  const found = ICON_KEYS.find((k) => k === value);
  // The column is free text; an unknown value is a data problem, not something to show clients.
  return found ?? ICON_KEYS[0];
};

function toSummary(c: SummaryRow | DetailRow) {
  const first = c.media[0]?.media;
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    iconKey: iconKeyOf(c.iconKey),
    sortOrder: c.sortOrder,
    seoTitle: c.seoTitle,
    seoDescription: c.seoDescription,
    coverImage: first ? toPublicMedia(first) : null,
  };
}

function toDetail(c: DetailRow) {
  return {
    ...toSummary(c),
    items: c.items.map((i) => ({
      id: i.id,
      slug: i.slug,
      name: i.name,
      description: i.description,
      sortOrder: i.sortOrder,
      media: i.media.map((m) => toPublicMedia(m.media)),
    })),
    media: c.media.map((m) => toPublicMedia(m.media)),
  };
}

function toAdmin(c: CategoryWithMedia) {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    iconKey: iconKeyOf(c.iconKey),
    sortOrder: c.sortOrder,
    isPublished: c.isPublished,
    seoTitle: c.seoTitle,
    seoDescription: c.seoDescription,
    itemCount: c._count.items,
    media: c.media.map((m) => toAdminMedia(m.media)),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

const optionalText = (v: string | null | undefined) =>
  v === undefined ? undefined : v === null ? null : sanitizeText(v) || null;

const AUDITED = [
  "name",
  "description",
  "iconKey",
  "seoTitle",
  "seoDescription",
  "isPublished",
] as const;

export interface CategoriesServiceDeps {
  repo: CategoriesRepository;
  audit: AuditService;
  invalidate: () => void;
  purgeMedia: MediaPurger;
}

export function createCategoriesService(deps: CategoriesServiceDeps) {
  const { repo, audit, invalidate } = deps;

  async function mustFind(id: string): Promise<CategoryWithMedia> {
    const row = await repo.findById(id);
    if (!row) throw notFound("Category not found");
    return row;
  }

  return {
    async listPublic() {
      return (await repo.listPublished()).map(toSummary);
    },

    async getPublic(slug: string) {
      const row = await repo.findPublishedBySlug(slug);
      if (!row) throw notFound("Category not found");
      return toDetail(row);
    },

    async listAdmin() {
      const rows = await repo.listAll();
      return rows.map(toAdmin);
    },

    async getAdmin(id: string) {
      return toAdmin(await mustFind(id));
    },

    async create(
      input: {
        name: string;
        slug?: string;
        description: string;
        iconKey: string;
        seoTitle?: string | null;
        seoDescription?: string | null;
        isPublished: boolean;
      },
      actor: AuditActor,
    ) {
      const name = sanitizeText(input.name);
      const description = sanitizeText(input.description);
      const slug = input.slug ?? slugify(name);
      if (name.length < 2 || description.length < 1 || slug.length < 1) {
        throw validationError("Name, description and slug must not be empty after cleaning", [
          { field: "name", message: "Name must contain readable text" },
        ]);
      }
      let created;
      try {
        created = await repo.create({
          slug,
          name,
          description,
          iconKey: input.iconKey,
          sortOrder: await repo.nextSortOrder(),
          isPublished: input.isPublished,
          seoTitle: optionalText(input.seoTitle) ?? null,
          seoDescription: optionalText(input.seoDescription) ?? null,
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("A category with this slug already exists");
        throw err;
      }
      invalidate();
      await audit.record({
        actor,
        action: "category.create",
        entity: "Category",
        entityId: created.id,
        diff: { slug, name, isPublished: input.isPublished },
      });
      return toAdmin(created);
    },

    async update(
      id: string,
      input: Partial<{
        name: string;
        description: string;
        iconKey: string;
        seoTitle: string | null;
        seoDescription: string | null;
        isPublished: boolean;
      }>,
      actor: AuditActor,
    ) {
      const before = await mustFind(id);
      const data: Prisma.CategoryUpdateInput = {};
      if (input.name !== undefined) data.name = sanitizeText(input.name);
      if (input.description !== undefined) data.description = sanitizeText(input.description);
      if (input.iconKey !== undefined) data.iconKey = input.iconKey;
      if (input.seoTitle !== undefined) data.seoTitle = optionalText(input.seoTitle);
      if (input.seoDescription !== undefined)
        data.seoDescription = optionalText(input.seoDescription);
      if (input.isPublished !== undefined) data.isPublished = input.isPublished;
      if (data.name === "" || data.description === "") {
        throw validationError("Name and description must not be empty after cleaning");
      }
      const updated = await repo.update(id, data);
      invalidate();
      await audit.record({
        actor,
        action: "category.update",
        entity: "Category",
        entityId: id,
        diff: diffFields(before, updated, AUDITED),
      });
      return toAdmin(updated);
    },

    async remove(id: string, actor: AuditActor) {
      const before = await mustFind(id);
      if ((await repo.countItems(id)) > 0) {
        throw conflict("Delete or move this category's items first");
      }
      const assets = await repo.galleryAssets(id);
      await repo.delete(id);
      await deps.purgeMedia(assets);
      invalidate();
      await audit.record({
        actor,
        action: "category.delete",
        entity: "Category",
        entityId: id,
        diff: { slug: before.slug, name: before.name },
      });
      return { id };
    },

    async reorder(ids: string[], actor: AuditActor) {
      assertSameIds(ids, await repo.allIds());
      await repo.setOrder(ids);
      invalidate();
      await audit.record({ actor, action: "category.reorder", entity: "Category", diff: { ids } });
      return { ids };
    },

    async reorderGallery(categoryId: string, ids: string[], actor: AuditActor) {
      await mustFind(categoryId);
      assertSameIds(ids, await repo.galleryIds(categoryId));
      await repo.setGalleryOrder(categoryId, ids);
      invalidate();
      await audit.record({
        actor,
        action: "category.media.reorder",
        entity: "Category",
        entityId: categoryId,
        diff: { ids },
      });
      return { ids };
    },
  };
}
export type CategoriesService = ReturnType<typeof createCategoriesService>;

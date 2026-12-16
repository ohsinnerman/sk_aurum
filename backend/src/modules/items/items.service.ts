import type { Prisma } from "../../generated/prisma/client.js";
import { diffFields } from "../../lib/diff.js";
import { conflict, notFound, validationError } from "../../lib/errors.js";
import { slugify } from "../../lib/ids.js";
import { buildMeta, parsePagination } from "../../lib/pagination.js";
import { isUniqueViolation } from "../../lib/prisma-errors.js";
import { assertSameIds } from "../../lib/reorder.js";
import { sanitizeText } from "../../lib/sanitize.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import { toAdminMedia } from "../media/media.mapper.js";
import type { MediaPurger } from "../media/media.purge.js";
import type { ItemsRepository } from "./items.repository.js";

type ItemRow = NonNullable<Awaited<ReturnType<ItemsRepository["findById"]>>>;

function toAdminItem(i: ItemRow) {
  return {
    id: i.id,
    categoryId: i.categoryId,
    slug: i.slug,
    name: i.name,
    description: i.description,
    isPublished: i.isPublished,
    sortOrder: i.sortOrder,
    media: i.media.map((m) => toAdminMedia(m.media)),
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
  };
}

const AUDITED = ["name", "slug", "description", "isPublished"] as const;

export function createItemsService(deps: {
  repo: ItemsRepository;
  audit: AuditService;
  invalidate: () => void;
  purgeMedia: MediaPurger;
}) {
  const { repo, audit, invalidate } = deps;

  async function mustFind(id: string): Promise<ItemRow> {
    const row = await repo.findById(id);
    if (!row) throw notFound("Item not found");
    return row;
  }

  async function update(
    id: string,
    data: Prisma.ProductItemUpdateInput,
    actor: AuditActor,
    action: string,
  ) {
    const before = await mustFind(id);
    let updated;
    try {
      updated = await repo.update(id, data);
    } catch (err) {
      if (isUniqueViolation(err))
        throw conflict("An item with this slug already exists in the category");
      throw err;
    }
    invalidate();
    await audit.record({
      actor,
      action,
      entity: "ProductItem",
      entityId: id,
      diff: diffFields(before, updated, AUDITED),
    });
    return toAdminItem(updated);
  }

  return {
    async list(query: {
      page: number;
      pageSize: number;
      categoryId?: string;
      published?: "true" | "false";
    }) {
      const page = parsePagination(query);
      const where: Prisma.ProductItemWhereInput = {
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.published ? { isPublished: query.published === "true" } : {}),
      };
      const { rows, total } = await repo.list(where, page.skip, page.take);
      return { items: rows.map(toAdminItem), meta: buildMeta(page, total) };
    },

    async get(id: string) {
      return toAdminItem(await mustFind(id));
    },

    async create(
      input: {
        categoryId: string;
        name: string;
        slug?: string;
        description: string;
        isPublished: boolean;
      },
      actor: AuditActor,
    ) {
      if (!(await repo.categoryExists(input.categoryId))) {
        throw validationError("Category does not exist", [
          { field: "categoryId", message: "Category does not exist" },
        ]);
      }
      const name = sanitizeText(input.name);
      const description = sanitizeText(input.description, { multiline: true });
      const slug = input.slug ?? slugify(name);
      if (name.length < 2 || description.length < 1 || slug.length < 1) {
        throw validationError("Name, description and slug must not be empty after cleaning");
      }
      let created;
      try {
        created = await repo.create({
          categoryId: input.categoryId,
          name,
          slug,
          description,
          isPublished: input.isPublished,
          sortOrder: await repo.nextSortOrder(input.categoryId),
        });
      } catch (err) {
        if (isUniqueViolation(err))
          throw conflict("An item with this slug already exists in the category");
        throw err;
      }
      invalidate();
      await audit.record({
        actor,
        action: "item.create",
        entity: "ProductItem",
        entityId: created.id,
        diff: { name, slug, categoryId: input.categoryId, isPublished: input.isPublished },
      });
      return toAdminItem(created);
    },

    async update(
      id: string,
      input: Partial<{ name: string; slug: string; description: string; isPublished: boolean }>,
      actor: AuditActor,
    ) {
      const data: Prisma.ProductItemUpdateInput = {};
      if (input.name !== undefined) data.name = sanitizeText(input.name);
      if (input.slug !== undefined) data.slug = input.slug;
      if (input.description !== undefined) {
        data.description = sanitizeText(input.description, { multiline: true });
      }
      if (input.isPublished !== undefined) data.isPublished = input.isPublished;
      if (data.name === "" || data.description === "") {
        throw validationError("Name and description must not be empty after cleaning");
      }
      return update(id, data, actor, "item.update");
    },

    publish: (id: string, actor: AuditActor) =>
      update(id, { isPublished: true }, actor, "item.publish"),
    unpublish: (id: string, actor: AuditActor) =>
      update(id, { isPublished: false }, actor, "item.unpublish"),

    async remove(id: string, actor: AuditActor) {
      const before = await mustFind(id);
      const assets = await repo.galleryAssets(id);
      await repo.delete(id);
      await deps.purgeMedia(assets);
      invalidate();
      await audit.record({
        actor,
        action: "item.delete",
        entity: "ProductItem",
        entityId: id,
        diff: { name: before.name, slug: before.slug },
      });
      return { id };
    },

    async reorder(categoryId: string, ids: string[], actor: AuditActor) {
      if (!(await repo.categoryExists(categoryId))) throw notFound("Category not found");
      assertSameIds(ids, await repo.idsInCategory(categoryId));
      await repo.setOrder(ids);
      invalidate();
      await audit.record({
        actor,
        action: "item.reorder",
        entity: "ProductItem",
        diff: { categoryId, ids },
      });
      return { ids };
    },

    async reorderGallery(itemId: string, ids: string[], actor: AuditActor) {
      await mustFind(itemId);
      assertSameIds(ids, await repo.galleryIds(itemId));
      await repo.setGalleryOrder(itemId, ids);
      invalidate();
      await audit.record({
        actor,
        action: "item.media.reorder",
        entity: "ProductItem",
        entityId: itemId,
        diff: { ids },
      });
      return { ids };
    },
  };
}
export type ItemsService = ReturnType<typeof createItemsService>;

import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

export interface NewEnquiry {
  name: string;
  email: string;
  phone: string | null;
  categoryId: string | null;
  message: string;
  consentAck: boolean;
  ipHash: string;
  userAgent: string | null;
}

export interface IdempotencyInput {
  key: string;
  scope: string;
  responseJson: unknown;
}

const withCategory = { category: { select: { name: true } } } as const;

export function createEnquiriesRepository(prisma: PrismaClient) {
  return {
    findPublishedCategory: (slug: string) =>
      prisma.category.findFirst({
        where: { slug, isPublished: true },
        select: { id: true, name: true },
      }),

    async notifyEmail(): Promise<string | null> {
      const row = await prisma.siteSetting.findUnique({
        where: { id: "singleton" },
        select: { email: true },
      });
      return row?.email ?? null;
    },

    findIdempotency: (key: string) => prisma.idempotencyRecord.findUnique({ where: { key } }),
    deleteIdempotency: (key: string) =>
      prisma.idempotencyRecord.deleteMany({ where: { key } }).then(() => undefined),

    /**
     * Saves the enquiry and, when a key is given, the idempotency record. A concurrent request with the same key
     * fails on the record's primary key; D1 has no transactions, so its enquiry is then deleted again before the
     * error is passed on (the caller replays the winner's response).
     */
    async createEnquiry(data: NewEnquiry, idempotency?: (id: string) => IdempotencyInput) {
      const enquiry = await prisma.enquiry.create({ data });
      if (idempotency) {
        const rec = idempotency(enquiry.id);
        try {
          await prisma.idempotencyRecord.create({
            data: { key: rec.key, scope: rec.scope, responseJson: rec.responseJson as never },
          });
        } catch (err) {
          await prisma.enquiry.delete({ where: { id: enquiry.id } }).catch(() => undefined);
          throw err;
        }
      }
      return enquiry;
    },

    async recordMailAttempt(id: string, failed: boolean): Promise<void> {
      await prisma.enquiry.update({
        where: { id },
        data: { emailFailed: failed, emailAttempts: { increment: 1 } },
      });
    },

    listEmailFailed: (take: number) =>
      prisma.enquiry.findMany({
        where: { emailFailed: true },
        orderBy: { createdAt: "asc" },
        take,
        include: withCategory,
      }),

    // ---- admin ----
    async list(where: Prisma.EnquiryWhereInput, skip: number, take: number) {
      const [rows, total] = await Promise.all([
        prisma.enquiry.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip,
          take,
          include: withCategory,
        }),
        prisma.enquiry.count({ where }),
      ]);
      return { rows, total };
    },
    listForExport: (where: Prisma.EnquiryWhereInput, take: number) =>
      prisma.enquiry.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
        include: withCategory,
      }),
    findById: (id: string) => prisma.enquiry.findUnique({ where: { id }, include: withCategory }),
    updateStatus: (id: string, status: Prisma.EnquiryUpdateInput["status"]) =>
      prisma.enquiry.update({ where: { id }, data: { status }, include: withCategory }),

    /**
     * Privacy deletion, matching the address in any letter case. Two separate statements (D1 has no transactions);
     * both are idempotent, so a failure in between is fixed by running the request again.
     */
    async deleteByEmail(email: string) {
      const address = email.toLowerCase();
      const enquiries =
        await prisma.$executeRaw`DELETE FROM "Enquiry" WHERE lower("email") = ${address}`;
      const interests =
        await prisma.$executeRaw`DELETE FROM "CareerInterest" WHERE lower("email") = ${address}`;
      return { enquiries, interests };
    },
  };
}
export type EnquiriesRepository = ReturnType<typeof createEnquiriesRepository>;

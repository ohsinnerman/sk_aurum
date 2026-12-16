import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

/**
 * POST /api/revalidate, called by the backend "Publish" action.
 * Header `x-revalidate-secret` must equal REVALIDATE_SECRET (constant-time compare; rejected if the env is unset).
 * Body `{ tags: string[] }`, limited to an allow-list.
 */

const ALLOWED_TAGS = new Set(["content", "categories", "openings"]);

function secretMatches(provided: string | null, expected: string): boolean {
  if (provided === null) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // timingSafeEqual throws on unequal lengths; compare against a same-length buffer so timing does not reveal the length.
  if (a.length !== b.length) {
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function POST(request: Request): Promise<NextResponse> {
  const expected = process.env.REVALIDATE_SECRET;
  if (!expected || !secretMatches(request.headers.get("x-revalidate-secret"), expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const tags = (body as { tags?: unknown } | null)?.tags;
  if (
    !Array.isArray(tags) ||
    tags.length === 0 ||
    !tags.every((t): t is string => typeof t === "string" && ALLOWED_TAGS.has(t))
  ) {
    return NextResponse.json(
      { error: `tags must be a non-empty array of: ${[...ALLOWED_TAGS].join(", ")}` },
      { status: 400 },
    );
  }

  for (const tag of new Set(tags)) revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
  return NextResponse.json({ revalidated: true, now: Date.now() });
}

import { validationError } from "./errors.js";

/**
 * PBKDF2-HMAC-SHA256 through WebCrypto, so the same code runs on Node and on Cloudflare Workers (no native modules).
 *
 * Cost note: the owner chose to run the API on the Workers Free plan, which allows about 10 ms of CPU per request.
 * OWASP recommends 600,000 iterations for PBKDF2-SHA256; that takes about 70 ms and does not fit. 25,000 iterations
 * take about 3 ms. This is a deliberate, accepted weakening: an offline attack on a stolen database is about 24 times
 * cheaper than at the OWASP level. Mitigations: 12-character minimum with mixed character classes, login rate limiting,
 * and very few admin accounts. The iteration count is stored in every hash, so raising PBKDF2_ITERATIONS later (for
 * example on the Workers Paid plan) needs no migration: new and reset passwords use the new cost, old hashes still verify.
 */
export const PBKDF2_ITERATIONS = 25_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;
const PREFIX = "pbkdf2-sha256";
/** Upper bound accepted from a stored hash, so a corrupted value cannot pin the CPU. */
// Cloudflare Workers refuse more than 100,000 rounds (verifyPassword then answers false); Node accepts this cap.
const MAX_ITERATIONS = 2_000_000;

const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64");
const unb64 = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, "base64"));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    KEY_BITS,
  );
  return new Uint8Array(bits);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

/** Format: `pbkdf2-sha256$<iterations>$<salt base64>$<hash base64>`. */
export async function hashPassword(
  password: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, iterations);
  return `${PREFIX}$${iterations}$${b64(salt)}$${b64(hash)}`;
}

/** Never throws: a malformed stored hash simply fails verification. */
export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    const [prefix, iter, salt, hash, extra] = stored.split("$");
    const iterations = Number(iter);
    if (prefix !== PREFIX || !salt || !hash || extra !== undefined) return false;
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS)
      return false;
    const expected = unb64(hash);
    if (expected.length !== KEY_BITS / 8) return false;
    return timingSafeEqual(await derive(password, unb64(salt), iterations), expected);
  } catch {
    return false;
  }
}

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

/** Returns a problem description, or null when the password is acceptable. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters`;
  }
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((re) => re.test(password));
  if (classes.length < 2) {
    return "Password must mix at least two of: lowercase, uppercase, digits, symbols";
  }
  return null;
}

export function assertStrongPassword(password: string): void {
  const problem = passwordProblem(password);
  if (problem) throw validationError(problem, [{ field: "password", message: problem }]);
}

/** sharp is a native module. The Worker uses media.image.workers.ts instead, so reaching this is a bug. */
export default function sharp(): never {
  throw new Error("sharp is not available on Cloudflare Workers");
}

/**
 * Stand-in for @fastify/multipart: `req.isMultipart()` and `req.parts()` over the already-buffered body, with the same
 * limits and 413 error codes (fileSize, files, fields, fieldSize, parts). Bodies are at most a few MB here, so parsing
 * from a buffer is fine on Workers.
 */
import { Buffer } from "node:buffer";
import fp from "fastify-plugin";

function limitError(code: string, message: string, statusCode = 413): Error {
  return Object.assign(new Error(message), { name: "FastifyError", code, statusCode });
}

interface Limits {
  fileSize: number;
  files: number;
  fields: number;
  fieldSize: number;
  parts: number;
}

function boundaryOf(contentType: string): string | null {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  return m ? (m[1] ?? m[2] ?? "").trim() : null;
}

function parseHeaders(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of block.split("\r\n")) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return out;
}

function dispositionParam(disposition: string, name: string): string | undefined {
  const m = new RegExp(`${name}="([^"]*)"`, "i").exec(disposition);
  return m?.[1];
}

export function* splitParts(
  body: Buffer,
  boundary: string,
): Generator<{ headers: Record<string, string>; data: Buffer }> {
  const delimiter = Buffer.from(`--${boundary}`);
  let start = body.indexOf(delimiter);
  if (start === -1) return;
  while (true) {
    start += delimiter.length;
    if (body.subarray(start, start + 2).toString() === "--") return;
    if (body.subarray(start, start + 2).toString() === "\r\n") start += 2;
    const next = body.indexOf(delimiter, start);
    if (next === -1)
      throw limitError(
        "FST_MP_PREMATURE_CLOSE",
        "the request was closed before the multipart data was fully parsed",
        400,
      );
    const part = body.subarray(start, next - 2); // drop the CRLF before the delimiter
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd === -1)
      throw limitError("FST_MP_PREMATURE_CLOSE", "malformed multipart part", 400);
    yield {
      headers: parseHeaders(part.subarray(0, headerEnd).toString("utf8")),
      data: part.subarray(headerEnd + 4),
    };
    start = next;
  }
}

export default fp(
  async (app: any, opts: any) => {
    const limits: Limits = {
      fileSize: opts.limits?.fileSize ?? 1024 * 1024,
      files: opts.limits?.files ?? Infinity,
      fields: opts.limits?.fields ?? Infinity,
      fieldSize: opts.limits?.fieldSize ?? 1024 * 1024,
      parts: opts.limits?.parts ?? Infinity,
    };

    // Multipart bodies are consumed by req.parts(), so the parser leaves the body untouched.
    app.addContentTypeParser("multipart/form-data", async () => undefined);

    app.decorateRequest("isMultipart", function (this: any) {
      return /^multipart\/form-data/i.test(String(this.headers["content-type"] ?? ""));
    });

    app.decorateRequest("parts", async function* (this: any) {
      const boundary = boundaryOf(String(this.headers["content-type"] ?? ""));
      if (!boundary)
        throw limitError("FST_INVALID_MULTIPART_CONTENT_TYPE", "the request is not multipart", 406);
      let parts = 0;
      let files = 0;
      let fields = 0;
      for (const { headers, data } of splitParts(this.raw.body as Buffer, boundary)) {
        if (++parts > limits.parts) throw limitError("FST_PARTS_LIMIT", "reach parts limit");
        const disposition = headers["content-disposition"] ?? "";
        const fieldname = dispositionParam(disposition, "name") ?? "";
        if (fieldname === "__proto__" || fieldname === "constructor") {
          throw limitError(
            "FST_PROTO_VIOLATION",
            "prototype property is not allowed as field name",
            400,
          );
        }
        const filename = dispositionParam(disposition, "filename");
        if (filename !== undefined) {
          if (++files > limits.files) throw limitError("FST_FILES_LIMIT", "reach files limit");
          const tooLarge = data.length > limits.fileSize;
          yield {
            type: "file",
            fieldname,
            filename,
            encoding: "7bit",
            mimetype: headers["content-type"] ?? "application/octet-stream",
            file: { resume() {}, truncated: tooLarge },
            toBuffer: async () => {
              if (tooLarge) throw limitError("FST_REQ_FILE_TOO_LARGE", "request file too large");
              return Buffer.from(data);
            },
          };
        } else {
          if (++fields > limits.fields) throw limitError("FST_FIELDS_LIMIT", "reach fields limit");
          const value = data.subarray(0, limits.fieldSize).toString("utf8");
          yield {
            type: "field",
            fieldname,
            value,
            valueTruncated: data.length > limits.fieldSize,
            mimetype: headers["content-type"] ?? "text/plain",
          };
        }
      }
    });
  },
  { name: "@fastify/multipart" },
);

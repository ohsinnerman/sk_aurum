import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from "fastify-type-provider-zod";
import { AppError, type ErrorCode } from "../lib/errors.js";

interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: unknown; requestId: string };
}

function codeForStatus(status: number): ErrorCode {
  switch (status) {
    case 401:
      return "UNAUTHENTICATED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 413:
      return "PAYLOAD_TOO_LARGE";
    case 415:
      return "UNSUPPORTED_MEDIA_TYPE";
    case 429:
      return "RATE_LIMITED";
    case 503:
      return "UNAVAILABLE";
    default:
      return status >= 500 ? "INTERNAL" : "VALIDATION_ERROR";
  }
}

const PUBLIC_MESSAGES: Partial<Record<ErrorCode, string>> = {
  PAYLOAD_TOO_LARGE: "Request body is too large",
  UNSUPPORTED_MEDIA_TYPE: "Unsupported media type",
  RATE_LIMITED: "Too many requests",
};

function body(code: ErrorCode, message: string, requestId: string, details?: unknown): ErrorBody {
  return { error: { code, message, ...(details === undefined ? {} : { details }), requestId } };
}

export function errorHandlerPlugin(opts: { exposeInternals: boolean }) {
  return fp(
    async (app) => {
      app.setNotFoundHandler((req, reply) => {
        void reply
          .code(404)
          .send(
            body("NOT_FOUND", `Route ${req.method} ${req.url.split("?")[0]} not found`, req.id),
          );
      });

      app.setErrorHandler((err: FastifyError | Error, req: FastifyRequest, reply: FastifyReply) => {
        if (reply.sent) return;

        if (hasZodFastifySchemaValidationErrors(err)) {
          const details = err.validation.map((v) => ({
            in: err.validationContext ?? "body",
            field: v.instancePath.replace(/^\//, "").replaceAll("/", ".") || null,
            message: v.message ?? "Invalid value",
          }));
          return void reply
            .code(400)
            .send(body("VALIDATION_ERROR", "Request validation failed", req.id, details));
        }

        if (err instanceof AppError) {
          return void reply.code(err.status).send(body(err.code, err.message, req.id, err.details));
        }

        if (isResponseSerializationError(err)) {
          req.log.error({ err }, "response failed schema serialization");
          return void reply.code(500).send(internal(req.id, err, opts.exposeInternals));
        }

        const status = (err as FastifyError).statusCode;
        if (typeof status === "number" && status >= 400 && status < 500) {
          const code = codeForStatus(status);
          const message = PUBLIC_MESSAGES[code] ?? clientMessage(err);
          return void reply.code(status).send(body(code, message, req.id));
        }

        req.log.error({ err }, "unhandled error");
        return void reply
          .code(status && status >= 500 ? status : 500)
          .send(internal(req.id, err, opts.exposeInternals));
      });
    },
    { name: "error-handler" },
  );
}

/** Fastify's own 4xx messages (bad JSON, missing body) are safe to show. */
function clientMessage(err: Error): string {
  return err.message || "Bad request";
}

function internal(requestId: string, err: Error, expose: boolean): ErrorBody {
  return body(
    "INTERNAL",
    "Internal server error",
    requestId,
    expose ? { name: err.name, message: err.message } : undefined,
  );
}

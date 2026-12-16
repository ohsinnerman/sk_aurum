import type { FastifyBaseLogger } from "fastify";
import type { Env } from "../../config/env.js";
import { ConsoleMailer } from "./console.js";
import { ResendMailer } from "./resend.js";
import { SmtpMailer } from "./smtp.js";
import type { Mailer } from "./types.js";

export type { Mailer, MailMessage } from "./types.js";
export { ConsoleMailer } from "./console.js";
export { MemoryMailer } from "./memory.js";
export { ResendMailer } from "./resend.js";
export { SmtpMailer } from "./smtp.js";

export function createMailer(env: Env, log: Pick<FastifyBaseLogger, "info">): Mailer {
  switch (env.MAIL_PROVIDER) {
    case "resend":
      // loadEnv guarantees these are set for the chosen provider.
      return new ResendMailer({ apiKey: env.RESEND_API_KEY ?? "", from: env.MAIL_FROM ?? "" });
    case "smtp":
      return new SmtpMailer({
        host: env.SMTP_HOST ?? "",
        port: env.SMTP_PORT,
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
        from: env.MAIL_FROM ?? "",
      });
    case "console":
      return new ConsoleMailer(log);
  }
}

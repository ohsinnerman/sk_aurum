import type { FastifyBaseLogger } from "fastify";
import type { MailMessage, Mailer } from "./types.js";

/** Development adapter: logs the message instead of sending it. */
export class ConsoleMailer implements Mailer {
  constructor(private readonly log: Pick<FastifyBaseLogger, "info">) {}

  async send(message: MailMessage): Promise<void> {
    this.log.info(
      { mail: { subject: message.subject, hasHtml: Boolean(message.html) } },
      "mail (console adapter, not sent)",
    );
    // The body is only printed in development consoles, never to structured logs.
    if (process.env.NODE_ENV === "development") {
      console.log(`\n--- mail to ${message.to} ---\n${message.subject}\n\n${message.text}\n---\n`);
    }
  }
}

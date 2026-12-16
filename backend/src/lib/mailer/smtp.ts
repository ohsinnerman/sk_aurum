import nodemailer, { type Transporter } from "nodemailer";
import type { MailMessage, Mailer } from "./types.js";

export interface SmtpOptions {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  from: string;
  /** Injected for tests. */
  transport?: Pick<Transporter, "sendMail">;
}

export class SmtpMailer implements Mailer {
  private readonly transport: Pick<Transporter, "sendMail">;
  constructor(private readonly opts: SmtpOptions) {
    this.transport =
      opts.transport ??
      nodemailer.createTransport({
        host: opts.host,
        port: opts.port,
        secure: opts.port === 465,
        auth: opts.user ? { user: opts.user, pass: opts.pass ?? "" } : undefined,
      });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.opts.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}

import type { MailMessage, Mailer } from "./types.js";

/** Test adapter: records messages and can be switched into failure mode. */
export class MemoryMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  failWith: Error | null = null;

  async send(message: MailMessage): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.sent.push({ ...message });
  }

  /** Make every following send() reject. Pass null to recover. */
  setFailing(failing: boolean | Error): void {
    this.failWith =
      failing === false ? null : failing === true ? new Error("mail provider down") : failing;
  }

  clear(): void {
    this.sent.length = 0;
  }
}

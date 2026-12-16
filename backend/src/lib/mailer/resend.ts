import type { MailMessage, Mailer } from "./types.js";

export interface ResendOptions {
  apiKey: string;
  from: string;
  /** Injected for tests. Defaults to global fetch. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Sends through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailer implements Mailer {
  private readonly fetchImpl: typeof fetch;
  constructor(private readonly opts: ResendOptions) {
    // Wrapped: Workers throw "Illegal invocation" when the global fetch is called as a method of another object.
    this.fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  async send(message: MailMessage): Promise<void> {
    const res = await this.fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.opts.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.opts.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
      }),
      signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10_000),
    });
    if (!res.ok) {
      // Status only: the response body can echo recipient addresses.
      throw new Error(`Resend responded with HTTP ${res.status}`);
    }
  }
}

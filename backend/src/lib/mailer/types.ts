export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Implementations throw on failure. Callers must catch and flag the enquiry as emailFailed. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

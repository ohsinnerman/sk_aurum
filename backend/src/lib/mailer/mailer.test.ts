import { describe, expect, it, vi } from "vitest";
import { testEnv } from "../../test-utils/app.js";
import { ConsoleMailer, MemoryMailer, ResendMailer, SmtpMailer, createMailer } from "./index.js";

const message = { to: "owner@example.com", subject: "Hi", text: "Body", html: "<p>Body</p>" };

describe("MemoryMailer", () => {
  it("stores sent messages and can fail on demand", async () => {
    const m = new MemoryMailer();
    await m.send(message);
    expect(m.sent).toEqual([message]);
    m.setFailing(true);
    await expect(m.send(message)).rejects.toThrow("mail provider down");
    expect(m.sent).toHaveLength(1);
    m.setFailing(new Error("custom"));
    await expect(m.send(message)).rejects.toThrow("custom");
    m.setFailing(false);
    await m.send(message);
    expect(m.sent).toHaveLength(2);
    m.clear();
    expect(m.sent).toHaveLength(0);
  });
});

describe("ConsoleMailer", () => {
  it("logs instead of sending, without the body", async () => {
    const info = vi.fn();
    await new ConsoleMailer({ info }).send(message);
    expect(info).toHaveBeenCalledOnce();
    expect(JSON.stringify(info.mock.calls)).not.toContain("Body");
  });
});

describe("ResendMailer", () => {
  it("posts to the Resend API with a bearer key", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await new ResendMailer({ apiKey: "re_key", from: "SK AURUM <hi@example.com>", fetchImpl }).send(
      message,
    );
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_key");
    expect(JSON.parse(init.body as string)).toMatchObject({
      from: "SK AURUM <hi@example.com>",
      to: ["owner@example.com"],
      subject: "Hi",
      text: "Body",
      html: "<p>Body</p>",
    });
  });

  it("omits html when absent and throws on HTTP errors without leaking the body", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response("owner@example.com rejected", { status: 422 }));
    const mailer = new ResendMailer({ apiKey: "k", from: "f@example.com", fetchImpl });
    await expect(mailer.send({ to: "a@b.co", subject: "s", text: "t" })).rejects.toThrow(
      "HTTP 422",
    );
    const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(init.body as string)).not.toHaveProperty("html");
    await expect(mailer.send(message)).rejects.not.toThrow(/rejected/);
  });
});

describe("SmtpMailer", () => {
  it("delegates to the transport", async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    await new SmtpMailer({
      host: "h",
      port: 587,
      from: "from@example.com",
      transport: { sendMail },
    }).send(message);
    expect(sendMail).toHaveBeenCalledWith({
      from: "from@example.com",
      to: "owner@example.com",
      subject: "Hi",
      text: "Body",
      html: "<p>Body</p>",
    });
  });

  it("builds a real transport when none is injected", () => {
    expect(
      new SmtpMailer({ host: "localhost", port: 465, user: "u", pass: "p", from: "f@example.com" }),
    ).toBeDefined();
    expect(new SmtpMailer({ host: "localhost", port: 25, from: "f@example.com" })).toBeDefined();
  });
});

describe("createMailer", () => {
  const log = { info: vi.fn() };
  it("picks the adapter from MAIL_PROVIDER", () => {
    expect(createMailer(testEnv(), log)).toBeInstanceOf(ConsoleMailer);
    expect(
      createMailer(
        testEnv({ MAIL_PROVIDER: "resend", RESEND_API_KEY: "k", MAIL_FROM: "a@b.co" }),
        log,
      ),
    ).toBeInstanceOf(ResendMailer);
    expect(
      createMailer(testEnv({ MAIL_PROVIDER: "smtp", SMTP_HOST: "h", MAIL_FROM: "a@b.co" }), log),
    ).toBeInstanceOf(SmtpMailer);
  });
});

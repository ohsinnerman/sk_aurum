import { createInterface } from "node:readline/promises";
import { AdminAccountError } from "../lib/admin-account.js";

/** Reads a line from the TTY without echoing it. */
export function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
      reject(new Error("No terminal available. Set ADMIN_EMAIL and ADMIN_PASSWORD instead."));
      return;
    }
    stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

export async function promptEmail(): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question("Owner email: ")).trim();
  } finally {
    rl.close();
  }
}

/** Email and password from ADMIN_EMAIL / ADMIN_PASSWORD, or asked for in the terminal (password typed twice). */
export async function askCredentials(): Promise<{ email: string; password: string }> {
  const email = process.env.ADMIN_EMAIL ?? (await promptEmail());
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await promptHidden("Password (min 12 characters, mixed): ");
    const again = await promptHidden("Repeat password: ");
    if (password !== again) throw new AdminAccountError("The passwords do not match");
  }
  return { email, password };
}

import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main id="admin-main" className="grid min-h-dvh place-items-center bg-paper-100 px-4 py-10">
      <div className="w-full max-w-md">
        <p className="mb-6 text-center font-display text-3xl tracking-wide text-ink-900">
          SK AURUM
          <span className="mt-1 block font-sans text-xs tracking-[0.24em] text-gold-800 uppercase">
            Admin
          </span>
        </p>
        <LoginForm />
      </div>
    </main>
  );
}

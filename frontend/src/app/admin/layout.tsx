import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminProviders } from "@/components/admin/AdminProviders";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | SK AURUM Admin" },
  robots: { index: false, follow: false },
};

/** The admin has its own tree: no site header, preloader, custom cursor or smooth scroll. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProviders>
      <a
        href="#admin-main"
        className="fixed top-3 left-3 z-[110] -translate-y-24 rounded-sm bg-gold-500 px-5 py-3 font-sans text-sm font-semibold text-ink-900 transition-transform duration-hover focus:translate-y-0"
      >
        Skip to content
      </a>
      {children}
    </AdminProviders>
  );
}

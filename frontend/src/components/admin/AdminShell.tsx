"use client";

import {
  BookOpenText,
  Boxes,
  FolderTree,
  Gauge,
  Image as ImageIcon,
  History,
  Inbox,
  Briefcase,
  LogOut,
  Menu,
  Settings as SettingsIcon,
  Users as UsersIcon,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/Toast";
import { AdminApiError, errorMessage } from "@/lib/admin/api";
import { formatDateTime } from "@/lib/admin/format";
import { useLogout, useMe, usePublish, usePublishedAt } from "@/lib/admin/hooks";
import type { AdminUser } from "@/lib/admin/types";
import { cn } from "@/lib/utils";
import { Button, IconButton, Notice, Spinner } from "./ui";
import { UserContext } from "./user-context";
import { useQueryClient } from "@tanstack/react-query";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: Gauge },
  { href: "/admin/content", label: "Content", icon: BookOpenText },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/items", label: "Items", icon: Boxes },
  { href: "/admin/media", label: "Media", icon: ImageIcon },
  { href: "/admin/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/admin/careers", label: "Careers", icon: Briefcase },
  { href: "/admin/settings", label: "Settings", icon: SettingsIcon, ownerOnly: true },
  { href: "/admin/users", label: "Users", icon: UsersIcon, ownerOnly: true },
  { href: "/admin/audit", label: "Audit", icon: History, ownerOnly: true },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

function NavList({
  user,
  pathname,
  onNavigate,
}: {
  user: AdminUser;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1">
      {NAV.filter((n) => !n.ownerOnly || user.role === "OWNER").map((n) => {
        const active = isActive(pathname, n.href);
        return (
          <li key={n.href}>
            <Link
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-sm border-l-2 px-3 text-sm font-medium transition-colors duration-fast",
                active
                  ? "border-gold-500 bg-paper-100 text-ink-900"
                  : "border-transparent text-ink-500 hover:bg-paper-100 hover:text-ink-900",
              )}
            >
              <n.icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function PublishControls() {
  const publish = usePublish();
  const published = usePublishedAt();
  const { toast } = useToast();

  async function onPublish() {
    try {
      const r = await publish.mutateAsync();
      if (r.revalidated) {
        toast({ title: "Published", description: "The website now shows your latest changes." });
      } else {
        toast({
          title: `Saved, but the website could not be refreshed: ${r.error ?? "unknown error"}`,
          duration: 12_000,
        });
      }
    } catch (err) {
      toast({ title: "Publish failed", description: errorMessage(err), duration: 10_000 });
    }
  }

  return (
    <div className="flex items-center gap-3">
      <p className="hidden text-xs text-ink-500 lg:block">
        Last published
        <br />
        <span className="font-semibold text-ink-900">
          {published.isPending ? "..." : formatDateTime(published.data)}
        </span>
      </p>
      <Button variant="primary" loading={publish.isPending} onClick={onPublish}>
        Publish
      </Button>
    </div>
  );
}

/** Client-side auth guard + chrome. Unauthenticated -> /admin/login (done by the API wrapper on 401). */
export function AdminShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null);
  // The menu belongs to the page it was opened on, so navigating closes it.
  const menuOpen = menuOpenFor === pathname;
  const setMenuOpen = (open: boolean) => setMenuOpenFor(open ? pathname : null);
  const logout = useLogout();
  const qc = useQueryClient();

  if (me.isPending) {
    return (
      <main id="admin-main" className="grid min-h-dvh place-items-center">
        <Spinner label="Checking your session" />
      </main>
    );
  }
  if (me.error || !me.data) {
    const unauth = me.error instanceof AdminApiError && me.error.status === 401;
    return (
      <main id="admin-main" className="mx-auto grid min-h-dvh max-w-md place-items-center p-6">
        {unauth ? (
          <Spinner label="Redirecting to sign in" />
        ) : (
          <Notice tone="error" title="Could not reach the admin service">
            <p>{me.error ? errorMessage(me.error) : "Please try again."}</p>
            <Button className="mt-3" onClick={() => me.refetch()}>
              Try again
            </Button>
          </Notice>
        )}
      </main>
    );
  }
  const user = me.data;

  async function onLogout() {
    try {
      await logout.mutateAsync();
    } catch {
      // Even if the call fails, leave: the cookies expire on their own.
    }
    qc.clear();
    window.location.replace("/admin/login");
  }

  return (
    <UserContext.Provider value={user}>
      <div className="min-h-dvh bg-paper-50 lg:grid lg:grid-cols-[16rem_1fr]">
        {/* Desktop sidebar */}
        <aside className="hidden border-r border-hairline bg-paper-50 lg:block">
          <div className="sticky top-0 flex h-dvh flex-col p-4">
            <p className="px-3 py-4 font-display text-2xl tracking-wide text-ink-900">
              SK AURUM
              <span className="mt-0.5 block font-sans text-xs tracking-[0.24em] text-gold-800 uppercase">
                Admin
              </span>
            </p>
            <nav aria-label="Admin" className="mt-4 flex-1 overflow-y-auto">
              <NavList user={user} pathname={pathname} />
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-40 border-b border-hairline bg-paper-50/95 backdrop-blur">
            <div className="flex min-h-16 items-center gap-2 px-3 sm:px-6">
              <IconButton
                label={menuOpen ? "Close menu" : "Open menu"}
                className="lg:hidden"
                aria-expanded={menuOpen}
                aria-controls="admin-mobile-nav"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? (
                  <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
                ) : (
                  <Menu aria-hidden="true" className="size-5" strokeWidth={1.5} />
                )}
              </IconButton>
              <p className="font-display text-xl text-ink-900 lg:hidden">SK AURUM</p>
              <div className="ml-auto flex items-center gap-2 sm:gap-4">
                <p className="hidden min-w-0 text-right text-xs sm:block">
                  <span className="block max-w-[16rem] truncate font-semibold text-ink-900">
                    {user.email}
                  </span>
                  <span className="text-ink-500">{user.role === "OWNER" ? "Owner" : "Editor"}</span>
                </p>
                <PublishControls />
                <Button onClick={onLogout} loading={logout.isPending} aria-label="Log out">
                  <LogOut aria-hidden="true" className="size-4" strokeWidth={1.5} />
                  <span className="hidden sm:inline">Log out</span>
                </Button>
              </div>
            </div>
            {menuOpen ? (
              <nav
                id="admin-mobile-nav"
                aria-label="Admin"
                className="border-t border-hairline bg-paper-50 p-3 lg:hidden"
              >
                <p className="px-3 pb-2 text-xs text-ink-500 sm:hidden">
                  {user.email} ({user.role === "OWNER" ? "Owner" : "Editor"})
                </p>
                <NavList user={user} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
              </nav>
            ) : null}
          </header>
          <main
            id="admin-main"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10"
          >
            {children}
          </main>
        </div>
      </div>
    </UserContext.Provider>
  );
}

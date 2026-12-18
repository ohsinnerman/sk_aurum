import Link from "next/link";
import fallback from "@/content/fallback.json";
import {
  legalName,
  mailtoLink,
  overlayNav,
  siteConfig,
  socialLinks,
  telLink,
  whatsappLink,
} from "@/lib/config/site.config";
import { BackToTop } from "./BackToTop";
import { FooterWordmark } from "./FooterWordmark";

interface FooterProps {
  /** Social URLs; empty strings are hidden. Defaults to site config. */
  social?: Record<string, string>;
  /** Overrides the config suffix (e.g. from API settings). */
  companySuffix?: string;
}

const linkClass =
  "link-underline inline-flex min-h-11 items-center font-sans text-sm text-ink-900 hover:text-gold-700";

/** H9. Footer: wordmark, link columns, contact, socials (only non-empty), copyright, back to top. */
export function Footer({
  social = siteConfig.social,
  companySuffix = siteConfig.companySuffix,
}: FooterProps) {
  const socials = socialLinks(social);
  const name = legalName({ brandName: siteConfig.brandName, companySuffix });
  const year = new Date().getFullYear();

  return (
    <footer id="site-footer" className="border-t border-gold-500/40 surface-ivory text-ink-900">
      <div className="container-bleed pt-[clamp(4rem,8vw,8rem)] pb-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <nav aria-label="Footer pages">
            <h2 className="eyebrow mb-4">Pages</h2>
            <ul>
              {overlayNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer products">
            <h2 className="eyebrow mb-4">Products</h2>
            <ul>
              {fallback.categories.map((c) => (
                <li key={c.slug}>
                  <Link href={`/products/${c.slug}`} className={linkClass}>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="eyebrow mb-4">Contact</h2>
            <ul>
              <li>
                <a href={telLink} className={`${linkClass} tabular`}>
                  {siteConfig.phone}
                </a>
              </li>
              <li>
                <a href={mailtoLink} className={linkClass}>
                  {siteConfig.email}
                </a>
              </li>
              <li>
                <a
                  href={whatsappLink(siteConfig.defaultWhatsAppText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  WhatsApp
                </a>
              </li>
            </ul>
          </div>

          {socials.length > 0 ? (
            <div>
              <h2 className="eyebrow mb-4">Follow</h2>
              <ul>
                {socials.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="mt-16 overflow-hidden md:mt-24">
          <FooterWordmark />
        </div>

        <div className="mt-8 flex flex-col gap-4 border-t border-hairline pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-6">
            <p className="text-sm text-ink-500">
              &copy; {year} {name}. All rights reserved.
            </p>
            {/* Discreet entry to the owner-only admin panel. /admin is already disallowed in robots.txt. */}
            <Link
              href="/admin/login"
              rel="nofollow"
              prefetch={false}
              className="link-underline inline-flex min-h-11 items-center self-start font-sans text-sm text-ink-500 hover:text-gold-700 sm:self-auto"
            >
              Admin sign-in
            </Link>
          </div>
          <BackToTop />
        </div>
      </div>
    </footer>
  );
}

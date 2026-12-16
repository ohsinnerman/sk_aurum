import { ArrowUpRight, FileText, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { telHref } from "@/lib/content";
import { siteConfig, whatsappLink } from "@/lib/config/site.config";

interface ContactTilesProps {
  phone?: string;
  email?: string;
  whatsappNumber?: string;
}

interface Tile {
  key: string;
  label: string;
  value: string;
  note: string;
  href: string;
  external?: boolean;
  icon: LucideIcon;
}

/**
 * The four enquiry options (brief 2.5) as large tiles: Call, Email, WhatsApp (with a prefilled message) and the
 * form anchor. Server component; the SpotlightCard supplies the hover glow. The whole tile is the link.
 */
export function ContactTiles({
  phone = siteConfig.phone,
  email = siteConfig.email,
  whatsappNumber = siteConfig.whatsappNumber,
}: ContactTilesProps) {
  const tiles: Tile[] = [
    {
      key: "call",
      label: "Call us",
      value: phone,
      note: "Speak to us directly.",
      href: telHref(phone),
      icon: Phone,
    },
    {
      key: "email",
      label: "Email us",
      value: email,
      note: "Write to us at any time.",
      href: `mailto:${email}`,
      icon: Mail,
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      value: phone,
      note: "Start a chat with a ready message.",
      href: whatsappLink(siteConfig.defaultWhatsAppText, whatsappNumber),
      external: true,
      icon: MessageCircle,
    },
    {
      key: "form",
      label: "Send an enquiry",
      value: "Use the form below",
      note: "Tell us what you are looking for.",
      href: "#enquiry-form",
      icon: FileText,
    },
  ];

  return (
    <ul className="grid gap-4 md:grid-cols-2 md:gap-6">
      {tiles.map(({ key, label, value, note, href, external, icon: Icon }) => (
        <li key={key} className="min-w-0">
          <SpotlightCard className="h-full">
            <a
              href={href}
              data-tile={key}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group flex h-full min-h-56 flex-col justify-between gap-10 p-6 sm:p-8 lg:p-10"
            >
              <div className="flex items-start justify-between">
                <Icon aria-hidden="true" className="size-9 text-gold-700" strokeWidth={1.25} />
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-6 text-ink-900 transition-transform duration-hover ease-out-expo group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-gold-700"
                  strokeWidth={1.25}
                />
              </div>
              <div>
                <p className="eyebrow mb-3">{label}</p>
                <p className="tabular font-display text-display-md [overflow-wrap:anywhere] text-ink-900">
                  {value}
                </p>
                <p className="mt-2 text-ink-500">{note}</p>
              </div>
            </a>
          </SpotlightCard>
        </li>
      ))}
    </ul>
  );
}

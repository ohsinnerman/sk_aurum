import { MagneticButton } from "@/components/motion/MagneticButton";
import { FadeIn } from "@/components/motion/FadeIn";
import { telHref } from "@/lib/content";
import { siteConfig, whatsappLink } from "@/lib/config/site.config";
import { PulsingWhatsApp } from "./PulsingWhatsApp";

interface ClosingCtaProps {
  headline: string;
  phone?: string;
  whatsappNumber?: string;
}

/**
 * H8. White closing band. The headline is huge ink serif; a slow champagne light sweeps behind it, so the type is
 * readable at every moment. The phone number is a magnetic tel link and the WhatsApp button pulses three times.
 */
export function ClosingCta({
  headline,
  phone = siteConfig.phone,
  whatsappNumber = siteConfig.whatsappNumber,
}: ClosingCtaProps) {
  const sentences = headline.split(/(?<=[.!?])\s+/).filter(Boolean);
  return (
    <section
      aria-labelledby="closing-heading"
      className="relative isolate overflow-hidden bg-paper-50 section-pad text-center"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-y-[12%] left-[10%] w-[80%] animate-[closing-sweep_14s_ease-in-out_infinite_alternate] bg-linear-to-r from-transparent via-gold-300/45 to-transparent blur-3xl" />
      </div>
      <div className="container-site">
        <FadeIn>
          <h2 id="closing-heading" className="font-display text-hero text-ink-900">
            {sentences.map((s, i) => (
              <span key={s} className={i === 1 ? "block italic" : "block"}>
                {s}
              </span>
            ))}
          </h2>
        </FadeIn>
        <span aria-hidden="true" className="mx-auto mt-12 block h-px w-24 bg-gold-500" />
        <FadeIn delay={0.15} className="mt-12 flex flex-col items-center gap-8">
          <MagneticButton>
            <a
              href={telHref(phone)}
              className="link-underline tabular inline-flex min-h-11 items-center font-display text-display-md text-ink-900"
            >
              Contact us: {phone}
            </a>
          </MagneticButton>
          <PulsingWhatsApp href={whatsappLink(siteConfig.defaultWhatsAppText, whatsappNumber)}>
            Message us on WhatsApp
          </PulsingWhatsApp>
        </FadeIn>
      </div>
    </section>
  );
}

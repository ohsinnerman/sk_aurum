import {
  BadgeIndianRupee,
  Eye,
  HeartHandshake,
  LayoutGrid,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

/** One icon per "Why choose" value, by position (quality, pricing, range, service, trust). */
export const valueIcons: readonly LucideIcon[] = [
  ShieldCheck,
  BadgeIndianRupee,
  LayoutGrid,
  HeartHandshake,
  Eye,
];

export const valueIcon = (index: number): LucideIcon =>
  valueIcons[index % valueIcons.length] ?? ShieldCheck;

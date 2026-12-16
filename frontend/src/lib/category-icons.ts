import {
  CookingPot,
  Refrigerator,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { IconKey } from "./types";

/** One consistent lucide icon per category. Rendered gold, 1.25 to 1.5 stroke. */
export const categoryIcons: Record<IconKey, LucideIcon> = {
  "home-appliances": Refrigerator,
  "beauty-personal-care": Sparkles,
  electronics: Smartphone,
  "groceries-daily-essentials": ShoppingBasket,
  "kitchen-household": CookingPot,
  "fashion-lifestyle": Shirt,
};

export function hasCategoryIcon(iconKey: string): iconKey is IconKey {
  return iconKey in categoryIcons;
}

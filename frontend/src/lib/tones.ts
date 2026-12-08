import { BedDouble, Package, ShoppingBasket, Shirt, Soup, type LucideIcon } from "lucide-react";
import type { Category, DonationStatus, MatchStatus, NeedStatus, OperationStatus, Stage, Urgency } from "./types";

/** Tonalités de la maquette : sage (vert), coral, amber, blue, muted. */
export type Tone = "sage" | "coral" | "amber" | "blue" | "muted";

export const TONE: Record<Tone, { tile: string; soft: string; badge: string; progress: string }> = {
  sage: { tile: "tile-sage", soft: "bg-sage-soft", badge: "badge-sage", progress: "progress-sage" },
  coral: { tile: "tile-coral", soft: "bg-coral-soft", badge: "badge-coral", progress: "progress-coral" },
  amber: { tile: "tile-amber", soft: "bg-amber-soft", badge: "badge-amber", progress: "progress-amber" },
  blue: { tile: "tile-blue", soft: "bg-blue-soft", badge: "badge-blue", progress: "progress-blue" },
  muted: { tile: "tile-muted", soft: "bg-muted-soft", badge: "badge-muted", progress: "progress-muted" },
};

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  food: Soup,
  clothing: Shirt,
  equipment: BedDouble,
  essentials: ShoppingBasket,
  other: Package,
};

export const URGENCY_TONE: Record<Urgency, Tone> = { critical: "coral", high: "amber", medium: "sage", low: "blue" };

export const NEED_TONE: Record<NeedStatus, Tone> = {
  declared: "blue", validated: "sage", partially_covered: "amber", covered: "sage", closed: "muted", rejected: "coral",
};
export const DONATION_TONE: Record<DonationStatus, Tone> = {
  published: "blue", reserved: "amber", collected: "sage", distributed: "sage", cancelled: "muted",
};
export const MATCH_TONE: Record<MatchStatus, Tone> = { proposed: "amber", accepted: "sage", refused: "coral", cancelled: "muted" };
export const STAGE_TONE: Record<Stage, Tone> = { reserved: "amber", collected: "blue", distributed: "sage" };
export const OPERATION_TONE: Record<OperationStatus, Tone> = { planned: "blue", in_progress: "coral", completed: "sage", cancelled: "muted" };

export const CATEGORIES: Category[] = ["food", "clothing", "equipment", "essentials", "other"];
export const URGENCIES: Urgency[] = ["critical", "high", "medium", "low"];

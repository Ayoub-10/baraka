import { Ban, Coins, EyeOff, HeartHandshake, PackageCheck, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n";
import type { Tone } from "./tones";
import type { Notification } from "./types";

const ICONS: Record<string, { icon: LucideIcon; tone: Tone }> = {
  need_validated: { icon: ShieldCheck, tone: "sage" },
  need_rejected: { icon: Ban, tone: "coral" },
  need_covered: { icon: HeartHandshake, tone: "sage" },
  need_closed: { icon: PackageCheck, tone: "sage" },
  match_proposed: { icon: HeartHandshake, tone: "coral" },
  match_accepted: { icon: HeartHandshake, tone: "sage" },
  match_refused: { icon: Ban, tone: "coral" },
  donation_reserved: { icon: Coins, tone: "amber" },
  donation_collected: { icon: PackageCheck, tone: "sage" },
  donation_distributed: { icon: PackageCheck, tone: "sage" },
  operation_planned: { icon: Truck, tone: "blue" },
  operation_updated: { icon: Truck, tone: "blue" },
  association_validated: { icon: ShieldCheck, tone: "sage" },
  association_revoked: { icon: Ban, tone: "coral" },
  content_hidden: { icon: EyeOff, tone: "muted" },
};

export function notificationIcon(kind: string) {
  return ICONS[kind] ?? { icon: HeartHandshake, tone: "blue" as Tone };
}

/** Construit [titre, détail] d'une notification dans la langue de l'utilisateur. */
export function useNotificationText() {
  const { t, tl, formatDate } = useI18n();
  return (n: Notification): [string, string] => {
    const [title, detail] = tl(`notifications.kinds.${n.kind}`);
    const params: Record<string, string | number> = { ...n.params };
    if (typeof params.date === "string") params.date = formatDate(params.date, true);
    if (typeof params.status === "string" && n.kind.startsWith("operation")) params.status = t(`status.operation.${params.status}`);
    const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, key) => String(params[key] ?? ""));
    return [fill(title), fill(detail ?? "")];
  };
}

import { Box, Clock3, MapPin } from "lucide-react";
import { useNavigate } from "react-router";
import { useI18n } from "@/i18n";
import { CATEGORY_ICON, DONATION_TONE, NEED_TONE, TONE, URGENCY_TONE, type Tone } from "@/lib/tones";
import type { DonationListItem, NeedListItem } from "@/lib/types";
import { Arrow, Badge, ProgressBar } from "./ui";

/** Carte « besoin » de la maquette (en-tête coloré, progression, action). */
export function NeedCard({ item }: { item: NeedListItem }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const Icon = CATEGORY_ICON[item.category];
  const open = item.status === "validated" || item.status === "partially_covered";
  const tone: Tone = open ? URGENCY_TONE[item.urgency] : NEED_TONE[item.status];
  return (
    <article className="card group overflow-hidden">
      <div className={`relative h-36 p-5 ${TONE[tone].soft}`}>
        <div className="absolute -end-4 -top-8 size-32 rounded-full border-[20px] border-white/25" />
        <span className="grid size-14 place-items-center rounded-2xl bg-white/70 text-primary shadow-sm"><Icon size={27} /></span>
        <span className={`absolute end-4 top-4 badge ${TONE[tone].badge} bg-white/85`}>
          {open ? t(`urgency.${item.urgency}`) : t(`status.need.${item.status}`)}
        </span>
      </div>
      <div className="p-5">
        <p className="eyebrow">{t(`categories.${item.category}`)}</p>
        <h3 className="mt-2 min-h-12 text-base font-extrabold leading-6">{item.title}</h3>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <MapPin size={14} />{item.commune}, {item.wilaya_name}
          {item.validator_name && <><span className="mx-1">·</span>{item.validator_name}</>}
        </div>
        <div className="mt-5 flex items-center justify-between text-xs">
          <span className="font-bold">{t("needs.covered", { n: item.progress })}</span>
          <span className="text-muted">{t("needs.remaining", { n: item.quantity_remaining, unit: item.unit })}</span>
        </div>
        <div className="mt-2"><ProgressBar value={item.progress} tone={tone === "muted" ? "sage" : tone} /></div>
        <button className="mt-5 flex w-full items-center justify-between rounded-2xl border border-line px-4 py-3 text-sm font-bold transition group-hover:border-primary group-hover:text-primary" onClick={() => navigate(`/besoins/${item.id}`)}>
          {t("needs.viewNeed")} <Arrow />
        </button>
      </div>
    </article>
  );
}

/** Ligne de liste de la maquette (« Mes dons » / « Suivi des opérations »). */
export function ListRow({ tone, title, badge, subtitle, meta, to, icon: Icon = Box }: {
  tone: Tone;
  title: string;
  badge: string;
  subtitle: string;
  meta?: string;
  to: string;
  icon?: typeof Box;
}) {
  const navigate = useNavigate();
  return (
    <article className="card flex cursor-pointer flex-col gap-5 p-5 transition hover:-translate-y-0.5 sm:flex-row sm:items-center" onClick={() => navigate(to)}>
      <div className={`icon-tile ${TONE[tone].tile}`}><Icon size={21} /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-3"><h3 className="font-extrabold">{title}</h3><Badge tone={tone}>{badge}</Badge></div>
        <p className="mt-2 text-sm text-muted">{subtitle}</p>
      </div>
      {meta && <div className="flex items-center gap-2 text-xs text-muted"><Clock3 size={15} />{meta}</div>}
      <button className="icon-button" aria-label={title} onClick={(e) => { e.stopPropagation(); navigate(to); }}><Arrow size={18} /></button>
    </article>
  );
}

export function DonationRow({ item }: { item: DonationListItem }) {
  const { t, formatDate } = useI18n();
  const tone = DONATION_TONE[item.status];
  const parts = [`${t(`categories.${item.category}`)} · ${item.commune}, ${item.wilaya_name}`];
  if (item.status === "published" || item.status === "reserved") parts.push(t("donations.available", { n: item.quantity_available, unit: item.unit }));
  return (
    <ListRow
      tone={tone}
      icon={CATEGORY_ICON[item.category]}
      title={item.title}
      badge={t(`status.donation.${item.status}`)}
      subtitle={parts.join(" · ")}
      meta={formatDate(item.created_at)}
      to={`/dons/${item.id}`}
    />
  );
}

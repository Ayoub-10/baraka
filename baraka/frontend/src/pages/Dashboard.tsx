import {
  Bell, Check, Clock3, Coins, Gift, HandHeart, HeartHandshake, Inbox, PackageCheck, Plus, ShieldCheck, Sparkles, Truck, UsersRound,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router";
import { NeedCard } from "@/components/cards";
import { Alert, Arrow, ErrorBox, Loader, StatCard } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { notificationIcon, useNotificationText } from "@/lib/notifications";
import { TONE } from "@/lib/tones";
import type { NeedListItem, Notification, Paginated, Summary } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export function DashboardPage() {
  const { t, formatNumber, formatDate, relative } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const summary = useApi<Summary>("/me/summary/");
  const role = user!.role;
  const needsQuery = role === "beneficiary" ? { mine: true, page_size: 3 } : { open: true, wilaya: user!.wilaya || undefined, page_size: 3 };
  const needs = useApi<Paginated<NeedListItem>>("/needs/", needsQuery);
  const fallback = useApi<Paginated<NeedListItem>>(
    role !== "beneficiary" && needs.data && needs.data.count === 0 && user!.wilaya ? "/needs/" : null,
    { open: true, page_size: 3 },
  );
  const activity = useApi<Paginated<Notification>>("/notifications/", { page_size: 3 });
  const notifText = useNotificationText();

  if (summary.loading && !summary.data) return <Loader />;
  if (summary.error) return <ErrorBox error={summary.error} onRetry={summary.reload} />;
  const s = summary.data!;
  const impact = s.impact;

  const hero: Record<string, { n: number; cta: string; secondary: string }> = {
    donor: { n: s.donations?.in_progress ?? 0, cta: "/dons/nouveau", secondary: "/operations" },
    association: { n: s.association?.needs_to_validate ?? 0, cta: "/operations/nouvelle", secondary: "/besoins?tab=toValidate" },
    beneficiary: { n: s.needs?.open ?? 0, cta: "/besoins/nouveau", secondary: "/besoins" },
    volunteer: { n: s.volunteer?.open_operations ?? 0, cta: "/operations", secondary: "/notifications" },
    admin: { n: s.admin?.associations_pending ?? 0, cta: "/admin", secondary: "/besoins" },
  };
  const h = hero[role];
  const shownNeeds = needs.data?.count ? needs.data.results : fallback.data?.results ?? needs.data?.results ?? [];

  return (
    <div className="space-y-8">
      {role === "association" && s.association && !s.association.is_validated && <Alert tone="amber">{t("dashboard.pendingAssociation")}</Alert>}

      <section className="hero-grid overflow-hidden rounded-[2rem] bg-primary-deep text-white shadow-card">
        <div className="relative z-10 p-7 sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold"><Sparkles size={14} />{t("dashboard.impactBadge")}</span>
          <h2 className="mt-5 max-w-xl font-display text-3xl leading-tight sm:text-5xl">{t(`dashboard.${role}.title`)}</h2>
          <p className="mt-4 max-w-lg text-sm leading-6 text-white/70 sm:text-base">{t(`dashboard.${role}.text`, { n: formatNumber(h.n) })}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button className="button-primary bg-white text-primary-deep hover:bg-sand" onClick={() => navigate(h.cta)}><Plus size={18} />{t(`dashboard.${role}.cta`)}</button>
            <button className="button-ghost" onClick={() => navigate(h.secondary)}>{t(`dashboard.${role}.secondary`)} <Arrow /></button>
          </div>
        </div>
        <div className="relative hidden min-h-[21rem] lg:block" aria-hidden>
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="absolute left-1/2 top-1/2 grid size-36 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-coral text-white shadow-[0_0_0_18px_rgba(255,255,255,.08)]">
            <HeartHandshake size={58} />
          </div>
          <div className="floating-card left-[12%] top-[18%]"><Check size={16} />{t("dashboard.floatCollected")}</div>
          <div className="floating-card bottom-[17%] right-[10%]"><Truck size={16} />{t("dashboard.floatDistribution")}</div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><RoleStats summary={s} /></section>

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="eyebrow">{t("dashboard.actNow")}</p><h2 className="section-title">{role === "beneficiary" ? t("dashboard.myNeeds") : t("dashboard.nearYou")}</h2></div>
          <NavLink className="link-action" to="/besoins">{t("dashboard.seeAllNeeds")} <Arrow size={16} /></NavLink>
        </div>
        {needs.loading && !needs.data ? <Loader /> : shownNeeds.length === 0 ? (
          <div className="card p-8 text-center text-sm text-muted">{t("common.empty")}</div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{shownNeeds.map((item) => <NeedCard item={item} key={item.id} />)}</div>
        )}
      </section>

      <section className="grid min-w-0 gap-5 xl:grid-cols-[1.45fr_1fr]">
        <article className="card min-w-0 p-6">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="min-w-0"><p className="eyebrow">{t("dashboard.traceability")}</p><h2 className="section-title">{t("dashboard.recentActivity")}</h2></div>
            <button className="icon-button" onClick={() => navigate("/notifications")} aria-label={t("nav.notifications")}><Arrow size={18} /></button>
          </div>
          <div className="mt-5 divide-y divide-line">
            {activity.data?.results.length === 0 && <p className="py-6 text-sm text-muted">{t("dashboard.noActivity")}</p>}
            {activity.data?.results.map((n) => {
              const { icon: Icon, tone } = notificationIcon(n.kind);
              const [title, detail] = notifText(n);
              return (
                <button key={n.id} className="flex w-full items-center gap-4 py-4 text-start" onClick={() => n.link && navigate(n.link)}>
                  <div className={`icon-tile shrink-0 ${TONE[tone].tile}`}><Icon size={19} /></div>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{title}</p><p className="mt-1 truncate text-xs text-muted">{detail}</p></div>
                  <time className="hidden text-xs text-muted sm:block">{relative(n.created_at)}</time>
                </button>
              );
            })}
          </div>
        </article>
        <article className="card relative min-w-0 overflow-hidden bg-sand p-6">
          <div className="absolute -bottom-14 -end-12 size-52 rounded-full border-[36px] border-white/30" />
          <div className="relative">
            <span className="grid size-11 place-items-center rounded-2xl bg-amber text-white"><Coins size={22} /></span>
            <p className="eyebrow mt-6">{t("dashboard.recognition")}</p>
            <h2 className="mt-2 font-display text-3xl">{t("dashboard.recognitionTitle")}</h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted">{t("dashboard.recognitionText")}</p>
            <p className="mt-4 text-sm font-extrabold">{formatNumber(impact.points)} {t("nav.tokensUnit")} · {t(`levels.${impact.level}`)}</p>
            <button className="button-dark mt-6" onClick={() => navigate("/jetons")}>{t("dashboard.recognitionCta")} <Arrow /></button>
          </div>
        </article>
      </section>
      {s.next_operation && (
        <p className="flex items-center gap-2 text-xs text-muted"><Clock3 size={14} />{t("dashboard.stats.nextOp", { date: formatDate(s.next_operation.scheduled_at, true) })}</p>
      )}
    </div>
  );
}

function RoleStats({ summary: s }: { summary: Summary }) {
  const { t, formatNumber, formatDate } = useI18n();
  const f = formatNumber;
  const level = t("dashboard.stats.level", { level: t(`levels.${s.impact.level}`) });
  const tokens = <StatCard icon={Coins} value={f(s.impact.points)} label={t("dashboard.stats.tokens")} note={level} tone="amber" />;

  if (s.donations && s.role !== "association") {
    const d = s.donations;
    return (
      <>
        <StatCard icon={Gift} value={f(d.total)} label={t("dashboard.stats.donations")} note={t("dashboard.stats.donationsNote", { n: d.this_month })} tone="sage" />
        <StatCard icon={HeartHandshake} value={f(d.families_helped)} label={t("dashboard.stats.families")} note={t("dashboard.stats.familiesNote", { n: d.wilayas_reached })} tone="coral" />
        <StatCard icon={Truck} value={f(d.in_progress)} label={t("dashboard.stats.inProgress")}
          note={s.next_operation ? t("dashboard.stats.nextOp", { date: formatDate(s.next_operation.scheduled_at, true) }) : t("dashboard.stats.noOp")} tone="blue" />
        {tokens}
      </>
    );
  }
  if (s.needs) {
    const n = s.needs;
    return (
      <>
        <StatCard icon={HandHeart} value={f(n.total)} label={t("dashboard.stats.needs")} note={t("dashboard.stats.needsOpen", { n: n.open })} tone="sage" />
        <StatCard icon={PackageCheck} value={f(n.items_received)} label={t("dashboard.stats.received")} note={t("dashboard.stats.receivedNote")} tone="coral" />
        <StatCard icon={Inbox} value={f(n.pending_proposals)} label={t("dashboard.stats.proposals")} note={t("dashboard.stats.proposalsNote")} tone="blue" />
        {tokens}
      </>
    );
  }
  if (s.association) {
    const a = s.association;
    return (
      <>
        <StatCard icon={ShieldCheck} value={f(a.needs_to_validate)} label={t("dashboard.stats.toValidate")} note={t("dashboard.stats.toValidateNote")} tone="amber" />
        <StatCard icon={Inbox} value={f(a.pending_matches)} label={t("dashboard.stats.pendingMatches")} note={t("dashboard.stats.pendingMatchesNote")} tone="coral" />
        <StatCard icon={Truck} value={f(a.ready_for_collection)} label={t("dashboard.stats.readyCollect")} note={t("dashboard.stats.readyCollectNote")} tone="blue" />
        <StatCard icon={PackageCheck} value={f(a.ready_for_distribution)} label={t("dashboard.stats.readyDistribute")} note={t("dashboard.stats.readyDistributeNote")} tone="sage" />
      </>
    );
  }
  if (s.volunteer) {
    const v = s.volunteer;
    return (
      <>
        <StatCard icon={UsersRound} value={f(v.joined)} label={t("dashboard.stats.joined")} tone="sage" />
        <StatCard icon={Clock3} value={f(v.upcoming)} label={t("dashboard.stats.upcoming")} tone="blue" />
        <StatCard icon={Check} value={f(v.completed)} label={t("dashboard.stats.completed")} tone="coral" />
        {tokens}
      </>
    );
  }
  if (s.admin) {
    const a = s.admin;
    return (
      <>
        <StatCard icon={UsersRound} value={f(a.users)} label={t("dashboard.stats.users")} note={t("dashboard.stats.usersNote", { n: a.users_active })} tone="blue" />
        <StatCard icon={ShieldCheck} value={f(a.associations_pending)} label={t("dashboard.stats.associationsPending")} note={t("dashboard.stats.associationsPendingNote")} tone="amber" />
        <StatCard icon={HeartHandshake} value={f(a.needs_active)} label={t("dashboard.stats.needsActive")} note={t("dashboard.stats.needsActiveNote", { n: a.needs_to_validate })} tone="coral" />
        <StatCard icon={PackageCheck} value={f(a.donations_distributed)} label={t("dashboard.stats.distributed")} note={t("dashboard.stats.distributedNote")} tone="sage" />
      </>
    );
  }
  return <StatCard icon={Bell} value="—" label="" tone="muted" />;
}

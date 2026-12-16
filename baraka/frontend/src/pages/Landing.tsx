import {
  BadgeCheck, Building2, CheckCircle2, Coins, Gift, HandHeart, HeartHandshake, History, LogIn, MapPinned, PackageCheck,
  ShieldCheck, Sparkles, Truck, UsersRound, type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";
import { Arrow, Brand } from "@/components/ui";
import { LANGUAGES, useI18n } from "@/i18n";
import { CATEGORIES, CATEGORY_ICON, TONE, type Tone } from "@/lib/tones";
import type { PublicStats } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type RoleKey = "donor" | "beneficiary" | "association" | "volunteer";

const STEPS: { key: string; icon: LucideIcon; tone: Tone }[] = [
  { key: "declare", icon: HandHeart, tone: "coral" },
  { key: "validate", icon: BadgeCheck, tone: "amber" },
  { key: "match", icon: HeartHandshake, tone: "blue" },
  { key: "distribute", icon: Truck, tone: "sage" },
];

const ROLES: { role: RoleKey; icon: LucideIcon; tone: Tone }[] = [
  { role: "donor", icon: Gift, tone: "sage" },
  { role: "beneficiary", icon: HandHeart, tone: "coral" },
  { role: "association", icon: Building2, tone: "blue" },
  { role: "volunteer", icon: UsersRound, tone: "amber" },
];

const CATEGORY_TONE: Tone[] = ["coral", "blue", "amber", "sage", "muted"];

const TRUST: { key: string; icon: LucideIcon }[] = [
  { key: "history", icon: History },
  { key: "privacy", icon: ShieldCheck },
  { key: "tokens", icon: Coins },
  { key: "wilayas", icon: MapPinned },
];

function LanguageSwitch({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  const { lang, setLang, t } = useI18n();
  if (compact) {
    return (
      <label>
        <span className="sr-only">{t("common.language")}</span>
        <select
          aria-label={t("common.language")}
          value={lang}
          onChange={(event) => {
            const language = LANGUAGES.find((l) => l.code === event.target.value);
            if (language) setLang(language.code);
          }}
          className="h-10 w-[3.6rem] rounded-xl border border-line bg-white px-2 text-xs font-extrabold text-primary max-[359px]:w-12"
        >
          {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
        </select>
      </label>
    );
  }
  return (
    <div role="group" aria-label={t("common.language")} className={`flex gap-1 rounded-2xl p-1 ${light ? "bg-white/10" : "bg-white shadow-card"}`}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          aria-pressed={lang === l.code}
          onClick={() => setLang(l.code)}
          className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
            lang === l.code
              ? light ? "bg-white text-primary" : "bg-mint-soft text-primary"
              : light ? "text-white/70 hover:text-white" : "text-muted hover:text-ink"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-base leading-7 text-muted">{text}</p>}
    </div>
  );
}

function ImpactStats() {
  const { t, formatNumber } = useI18n();
  const { data, error } = useApi<PublicStats>("/stats/public/");
  if (error) return null;

  const items: { key: keyof PublicStats; label: string; icon: LucideIcon; tone: Tone }[] = [
    { key: "members", label: "landing.stats.members", icon: UsersRound, tone: "sage" },
    { key: "associations_validated", label: "landing.stats.associations", icon: Building2, tone: "blue" },
    { key: "needs_covered", label: "landing.stats.needsCovered", icon: CheckCircle2, tone: "amber" },
    { key: "items_distributed", label: "landing.stats.items", icon: PackageCheck, tone: "coral" },
  ];

  return (
    <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <SectionHeading eyebrow={t("landing.statsEyebrow")} title={t("landing.statsTitle")} />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ key, label, icon: Icon, tone }) => (
          <article key={key} className="card flex flex-col items-start gap-4 p-6">
            <div className={`icon-tile ${TONE[tone].tile}`}><Icon size={21} /></div>
            <div>
              <p className="text-3xl font-extrabold tracking-tight" aria-live="polite">
                {data ? formatNumber(data[key]) : <span className="inline-block h-8 w-16 animate-pulse rounded-lg bg-line align-middle" />}
              </p>
              <p className="mt-1 text-sm font-semibold text-muted">{t(label)}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function LandingPage() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Barre supérieure */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-3 max-[359px]:gap-1 max-[359px]:px-3 sm:gap-3 sm:px-8">
          <Link to="/" aria-label={t("common.appName")}><Brand compact /></Link>
          <div className="ms-auto hidden md:block"><LanguageSwitch /></div>
          <div className="ms-auto rtl:ms-0 md:hidden"><LanguageSwitch compact /></div>
          <Link to="/connexion" className="button-subtle size-10 shrink-0 p-0 sm:h-11 sm:w-auto sm:px-4 sm:py-2" aria-label={t("landing.login")}>
            <LogIn size={17} className="sm:hidden" />
            <span className="sr-only sm:not-sr-only">{t("landing.login")}</span>
          </Link>
          <Link to="/inscription" className="button-primary ms-0 shrink-0 px-3 py-2 text-xs sm:px-5 sm:py-3 sm:text-sm">{t("landing.signup")}</Link>
        </div>
      </header>

      {/* Hero */}
      <section className="auth-panel relative overflow-hidden text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:py-28">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-white/80">
              <Sparkles size={14} />{t("landing.badge")}
            </span>
            <h1 className="mt-6 font-display text-5xl leading-[1.05] sm:text-6xl">{t("auth.heroTitle")}</h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-white/75 sm:text-lg">{t("landing.heroText")}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/inscription" className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-extrabold text-primary shadow-soft transition hover:bg-mint-soft">
                {t("landing.ctaJoin")}<Arrow />
              </Link>
              <Link to="/connexion" className="inline-flex items-center gap-2 rounded-2xl border border-white/25 px-6 py-3.5 text-sm font-extrabold text-white transition hover:bg-white/10">
                {t("landing.ctaLogin")}
              </Link>
            </div>
          </div>

          <div className="relative hidden h-96 lg:block" aria-hidden="true">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="absolute left-1/2 top-1/2 grid size-28 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[2rem] bg-white text-primary shadow-2xl">
              <HeartHandshake size={52} strokeWidth={1.8} />
            </div>
            <div className="floating-card start-0 top-10"><HandHeart size={16} className="text-coral" />{t("landing.floatNeed")}</div>
            <div className="floating-card bottom-12 end-0"><PackageCheck size={16} className="text-amber" />{t("landing.floatDonation")}</div>
            <div className="floating-card bottom-0 start-10"><History size={16} className="text-sage" />{t("landing.floatTrace")}</div>
          </div>
        </div>
      </section>

      <ImpactStats />

      {/* Comment ça marche */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading eyebrow={t("landing.howEyebrow")} title={t("landing.howTitle")} />
          <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ key, icon: Icon, tone }, i) => (
              <li key={key} className="relative rounded-3xl border border-line bg-canvas p-6">
                <span className="absolute end-5 top-5 font-display text-4xl text-line">{i + 1}</span>
                <div className={`icon-tile ${TONE[tone].tile}`}><Icon size={21} /></div>
                <h3 className="mt-5 text-base font-extrabold">{t(`landing.steps.${key}.title`)}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{t(`landing.steps.${key}.text`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pour qui ? */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <SectionHeading eyebrow={t("landing.rolesEyebrow")} title={t("landing.rolesTitle")} />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map(({ role, icon: Icon, tone }) => (
            <Link key={role} to="/inscription" state={{ role }} className="card group flex flex-col p-6 transition hover:-translate-y-1 hover:shadow-soft">
              <div className={`icon-tile ${TONE[tone].tile}`}><Icon size={21} /></div>
              <h3 className="mt-5 text-lg font-extrabold">{t(`roles.${role}`)}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted">{t(`auth.roleHint.${role}`)}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-primary">
                {t("landing.roleCta")}<span className="transition group-hover:translate-x-1 rtl:group-hover:-translate-x-1"><Arrow size={15} /></span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Catégories */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading eyebrow={t("landing.categoriesEyebrow")} title={t("landing.categoriesTitle")} text={t("landing.categoriesText")} />
          <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map((category, i) => {
              const Icon = CATEGORY_ICON[category];
              const tone = CATEGORY_TONE[i];
              return (
                <div key={category} className={`flex flex-col items-center gap-3 rounded-3xl p-6 text-center ${TONE[tone].soft}`}>
                  <div className={`icon-tile ${TONE[tone].tile}`}><Icon size={21} /></div>
                  <span className="text-sm font-extrabold">{t(`categories.${category}`)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Confiance */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <SectionHeading eyebrow={t("landing.trustEyebrow")} title={t("landing.trustTitle")} />
        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {TRUST.map(({ key, icon: Icon }) => (
            <div key={key} className="card flex items-start gap-4 p-6">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint-soft text-primary"><Icon size={21} /></div>
              <div>
                <h3 className="text-base font-extrabold">{t(`landing.trust.${key}.title`)}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{t(`landing.trust.${key}.text`)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Appel final + pied de page */}
      <footer className="token-showcase relative overflow-hidden text-white">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center sm:px-8">
          <h2 className="font-display text-4xl leading-tight sm:text-5xl">{t("landing.finalTitle")}</h2>
          <p className="mt-4 text-base text-white/70">{t("landing.finalText")}</p>
          <Link to="/inscription" className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-sm font-extrabold text-primary shadow-soft transition hover:bg-mint-soft">
            {t("landing.ctaJoin")}<Arrow />
          </Link>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-5 py-8 sm:flex-row sm:px-8">
            <Brand light />
            <div className="sm:ms-auto"><LanguageSwitch light /></div>
            <p className="text-xs font-bold text-white/50">{t("landing.footerNote")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { Check, HeartHandshake, KeyRound, MapPin, PackageCheck, ShieldCheck, UsersRound, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Alert, EmptyState, ErrorBox, Field, Loader, PageHeader, Pagination, Select, TextArea, WilayaOptions, initials } from "@/components/ui";
import { LANGUAGES, useI18n } from "@/i18n";
import { ApiError, api, type FieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notificationIcon, useNotificationText } from "@/lib/notifications";
import { TONE } from "@/lib/tones";
import type { Lang, Notification, Paginated, PublicStats, Summary } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/* ------------------------------ Notifications (FP8) ------------------------------ */
export function NotificationsPage() {
  const { t, relative } = useI18n();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload, setData } = useApi<Paginated<Notification>>("/notifications/", { page });
  const text = useNotificationText();

  const markAll = async () => {
    await api.post("/notifications/read-all/");
    reload();
  };
  const open = async (n: Notification) => {
    if (!n.is_read) {
      await api.post(`/notifications/${n.id}/read/`).catch(() => {});
      setData((d) => d && { ...d, results: d.results.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) });
    }
    if (n.link) navigate(n.link);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow={t("notifications.eyebrow")} title={t("notifications.title")}
        action={<button className="button-subtle" onClick={markAll}>{t("notifications.markAll")}</button>} />
      <div className="mt-8">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data?.results.length === 0 ? <EmptyState text={t("notifications.empty")} /> : (
          <div className="card divide-y divide-line overflow-hidden">
            {data?.results.map((n) => {
              const { icon: Icon, tone } = notificationIcon(n.kind);
              const [title, detail] = text(n);
              return (
                <button className={`flex w-full gap-4 p-5 text-start transition hover:bg-canvas ${n.is_read ? "opacity-60" : "bg-white"}`} key={n.id} onClick={() => open(n)}>
                  <div className={`icon-tile shrink-0 ${TONE[tone].tile}`}><Icon size={19} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-4"><p className="text-sm font-extrabold">{title}</p>{!n.is_read && <span className="mt-1 size-2 shrink-0 rounded-full bg-coral" />}</div>
                    <p className="mt-1 text-xs leading-5 text-muted">{detail}</p>
                    <p className="mt-2 text-[0.68rem] font-bold text-muted">{relative(n.created_at)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {data && <Pagination page={page} count={data.count} onChange={setPage} />}
      </div>
    </div>
  );
}

/* ------------------------------ Communauté ------------------------------ */
export function CommunityPage() {
  const { t, formatNumber } = useI18n();
  const { data, loading, error, reload } = useApi<PublicStats>("/stats/public/");
  if (loading && !data) return <Loader />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  const cards: [number, string, LucideIcon][] = [
    [data.associations_validated, "community.associations", ShieldCheck],
    [data.members, "community.members", UsersRound],
    [data.active_wilayas, "community.wilayas", MapPin],
    [data.needs_covered, "community.needsCovered", HeartHandshake],
    [data.donations_distributed, "community.distributed", PackageCheck],
    [data.items_distributed, "community.items", Check],
  ];
  return (
    <div className="text-center">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow">{t("community.eyebrow")}</p>
        <h2 className="mt-3 font-display text-4xl sm:text-5xl">{t("community.title")}</h2>
        <p className="mt-4 text-sm leading-7 text-muted">{t("community.text")}</p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {cards.map(([value, label, Icon]) => (
          <article className="card p-8" key={label}>
            <Icon className="mx-auto text-primary" size={28} />
            <p className="mt-5 font-display text-4xl">{formatNumber(value)}</p>
            <p className="mt-2 text-sm text-muted">{t(label)}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Jetons Baraka ------------------------------ */
const TOKEN_STYLES = [
  { key: "algerie", colors: "from-emerald-700 via-white to-red-500" },
  { key: "soleil", colors: "from-amber-300 to-orange-500" },
  { key: "espoir", colors: "from-teal-300 to-emerald-700" },
  { key: "nuit", colors: "from-indigo-400 to-slate-900" },
];

export function TokensPage() {
  const { t, formatNumber } = useI18n();
  const { user, updateUser } = useAuth();
  const { data, loading, error, reload } = useApi<Summary>("/me/summary/");
  const [selected, setSelected] = useState(user?.token_style ?? "algerie");
  const [saved, setSaved] = useState(false);
  if (loading && !data) return <Loader />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  const impact = data.impact;
  const current = TOKEN_STYLES.find((s) => s.key === selected) ?? TOKEN_STYLES[0];
  const progress = impact.next_threshold ? Math.min(100, Math.round((impact.points * 100) / impact.next_threshold)) : 100;
  const stats: [number, string][] = [
    [data.donations?.total ?? data.volunteer?.joined ?? data.needs?.total ?? 0, "tokens.statDonations"],
    [data.donations?.families_helped ?? 0, "tokens.statFamilies"],
    [data.donations?.wilayas_reached ?? 0, "tokens.statWilayas"],
  ];
  const save = async () => {
    await updateUser({ token_style: selected });
    setSaved(true);
  };

  return (
    <div className="grid gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <section className="token-showcase rounded-[2rem] bg-primary-deep p-8 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/60">{t("tokens.balance")}</p>
        <div className="mt-4 flex items-center gap-4">
          <div className={`grid size-20 place-items-center rounded-full bg-gradient-to-br ${current.colors} shadow-xl`}><HeartHandshake size={34} className="text-white drop-shadow" /></div>
          <div><p className="text-5xl font-extrabold">{formatNumber(impact.points)}</p><p className="mt-1 text-sm text-white/60">{t("tokens.unit")}</p></div>
        </div>
        <div className="mt-10 rounded-3xl bg-white/10 p-5">
          <div className="flex justify-between gap-3 text-sm">
            <b>{t("tokens.level", { level: t(`tokens.levels.${impact.level}`) })}</b>
            <span className="text-white/60">{impact.next_level && impact.next_threshold ? t("tokens.toNext", { n: formatNumber(impact.next_threshold - impact.points), level: t(`tokens.levels.${impact.next_level}`) }) : t("tokens.maxLevel")}</span>
          </div>
          <div className="mt-3 h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-coral" style={{ width: `${progress}%` }} /></div>
        </div>
        <div className="mt-8 grid grid-cols-3 gap-3 text-center">
          {stats.map(([value, label]) => <div className="rounded-2xl bg-white/5 p-3" key={label}><b className="text-xl">{formatNumber(value)}</b><p className="mt-1 text-[0.68rem] text-white/55">{t(label)}</p></div>)}
        </div>
      </section>
      <section className="card p-6 sm:p-8">
        <p className="eyebrow">{t("tokens.personalization")}</p>
        <h2 className="section-title">{t("tokens.choose")}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{t("tokens.chooseText")}</p>
        <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {TOKEN_STYLES.map((style) => (
            <button key={style.key} onClick={() => { setSelected(style.key); setSaved(false); }} aria-pressed={selected === style.key}
              className={`rounded-2xl border p-3 transition ${selected === style.key ? "border-primary bg-mint-soft ring-2 ring-primary/10" : "border-line hover:border-muted"}`}>
              <span className={`mx-auto grid size-14 place-items-center rounded-full bg-gradient-to-br ${style.colors}`}><HeartHandshake size={23} className="text-white" /></span>
              <span className="mt-3 block text-xs font-bold">{t(`tokens.styles.${style.key}`)}</span>
              {selected === style.key && <span className="mt-2 inline-flex size-5 items-center justify-center rounded-full bg-primary text-white"><Check size={12} /></span>}
            </button>
          ))}
        </div>
        <div className="mt-8 rounded-3xl bg-canvas p-5">
          <p className="text-sm font-extrabold">{t("tokens.howTo")}</p>
          <div className="mt-4 space-y-3 text-sm text-muted">
            <p className="flex items-center justify-between gap-3"><span>{t("tokens.ruleDistributed")}</span><b className="text-primary">+{impact.rules.distributed_donation}</b></p>
            <p className="flex items-center justify-between gap-3"><span>{t("tokens.ruleOperation")}</span><b className="text-primary">+{impact.rules.operation}</b></p>
            <p className="flex items-center justify-between gap-3"><span>{t("tokens.ruleProfile")}</span><b className="text-primary">+{impact.rules.profile_complete}</b></p>
          </div>
          <p className="mt-4 text-[0.68rem] text-muted">{t("tokens.disclaimer")}</p>
        </div>
        <button className="button-primary mt-6 w-full justify-center" onClick={save}>{saved ? <><Check size={17} />{t("tokens.saved")}</> : t("tokens.saveStyle")}</button>
      </section>
    </div>
  );
}

/* ------------------------------ Mon compte ------------------------------ */
export function AccountPage() {
  const { t, formatDate } = useI18n();
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    first_name: user!.first_name, last_name: user!.last_name, email: user!.email, phone: user!.phone, wilaya: user!.wilaya,
    commune: user!.commune, language: user!.language,
  });
  const [assoc, setAssoc] = useState({
    name: user!.association?.name ?? "", registration_number: user!.association?.registration_number ?? "",
    description: user!.association?.description ?? "", address: user!.association?.address ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const [pwd, setPwd] = useState({ current_password: "", new_password: "" });
  const [pwdErrors, setPwdErrors] = useState<FieldErrors>({});
  const [pwdSaved, setPwdSaved] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => { setForm((f) => ({ ...f, [key]: e.target.value })); setSaved(false); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrors({});
    try {
      await updateUser({ ...form, ...(user!.association ? { association: assoc } : {}) });
      setSaved(true);
    } catch (err) {
      setErrors(err instanceof ApiError ? err.fields : { detail: t("common.error") });
    }
  };
  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwdErrors({});
    setPwdSaved(false);
    try {
      await api.post("/auth/me/password/", pwd);
      setPwd({ current_password: "", new_password: "" });
      setPwdSaved(true);
    } catch (err) {
      setPwdErrors(err instanceof ApiError ? err.fields : { detail: t("common.error") });
    }
  };

  return (
    <div className="grid gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <aside className="card h-fit p-6 text-center">
        <div className="mx-auto grid size-24 place-items-center rounded-full bg-sand font-display text-3xl text-primary">{initials(user!.display_name)}</div>
        <h2 className="mt-4 text-xl font-extrabold">{user!.display_name}</h2>
        <p className="mt-1 text-sm text-muted">{t(`roles.${user!.role}`)}{user!.wilaya_name && ` · ${user!.wilaya_name}`}</p>
        {user!.association && (
          <span className={`badge mt-4 ${user!.association.is_validated ? "badge-sage" : "badge-amber bg-amber-soft"}`}>
            <ShieldCheck size={13} />{user!.association.is_validated ? t("account.verified") : t("account.pending")}
          </span>
        )}
        <div className="mt-6 border-t border-line pt-5 text-start">
          <p className="eyebrow">{t("account.memberSince", { date: formatDate(user!.date_joined) })}</p>
          <p className="mt-3 text-sm leading-6 text-muted">{user!.email}</p>
        </div>
      </aside>
      <div className="space-y-6">
        <form className="card p-6 sm:p-8" onSubmit={submit} noValidate>
          <p className="eyebrow">{t("account.eyebrow")}</p>
          <h2 className="section-title">{t("account.title")}</h2>
          {errors.detail && <div className="mt-5"><Alert tone="coral">{errors.detail}</Alert></div>}
          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            <Field label={t("auth.firstName")} value={form.first_name} onChange={set("first_name")} error={errors.first_name} />
            <Field label={t("auth.lastName")} value={form.last_name} onChange={set("last_name")} error={errors.last_name} />
            <Field label={t("common.email")} type="email" value={form.email} onChange={set("email")} error={errors.email} />
            <Field label={t("common.phone")} type="tel" value={form.phone} onChange={set("phone")} error={errors.phone} />
            <Select label={t("common.wilaya")} value={form.wilaya} onChange={set("wilaya")} error={errors.wilaya}><WilayaOptions placeholder={t("common.chooseWilaya")} /></Select>
            <Field label={t("common.commune")} value={form.commune} onChange={set("commune")} error={errors.commune} />
            <Select label={t("common.language")} value={form.language} onChange={(e) => setForm((f) => ({ ...f, language: e.target.value as Lang }))}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </Select>
            <Field label={t("admin.changeRole")} value={t(`roles.${user!.role}`)} disabled />
          </div>
          {user!.association && (
            <>
              <h3 className="mt-8 text-sm font-extrabold">{t("account.associationSection")}</h3>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <Field label={t("auth.associationName")} value={assoc.name} onChange={(e) => setAssoc((a) => ({ ...a, name: e.target.value }))} />
                <Field label={t("auth.registrationNumber")} value={assoc.registration_number} onChange={(e) => setAssoc((a) => ({ ...a, registration_number: e.target.value }))} />
                <Field className="sm:col-span-2" label={t("common.address")} value={assoc.address} onChange={(e) => setAssoc((a) => ({ ...a, address: e.target.value }))} />
                <TextArea className="sm:col-span-2" label={t("auth.associationDescription")} value={assoc.description} onChange={(e) => setAssoc((a) => ({ ...a, description: e.target.value }))} />
              </div>
            </>
          )}
          <div className="mt-8 flex items-center justify-end gap-4">
            {saved && <span className="flex items-center gap-1.5 text-xs font-bold text-primary"><Check size={14} />{t("account.saved")}</span>}
            <button className="button-primary">{t("account.saveChanges")}</button>
          </div>
        </form>
        <form className="card p-6 sm:p-8" onSubmit={changePassword} noValidate>
          <p className="eyebrow">{t("account.security")}</p>
          <h2 className="section-title flex items-center gap-2"><KeyRound size={20} />{t("account.passwordTitle")}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field label={t("account.currentPassword")} type="password" autoComplete="current-password" value={pwd.current_password} onChange={(e) => setPwd((p) => ({ ...p, current_password: e.target.value }))} error={pwdErrors.current_password} />
            <Field label={t("account.newPassword")} type="password" autoComplete="new-password" value={pwd.new_password} onChange={(e) => setPwd((p) => ({ ...p, new_password: e.target.value }))} error={pwdErrors.new_password} hint={t("auth.passwordHint")} />
          </div>
          <div className="mt-6 flex items-center justify-end gap-4">
            {pwdSaved && <span className="flex items-center gap-1.5 text-xs font-bold text-primary"><Check size={14} />{t("account.passwordChanged")}</span>}
            <button className="button-dark" disabled={!pwd.current_password || !pwd.new_password}>{t("common.save")}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return <EmptyState text={`${t("common.notFound")} — ${t("common.notFoundText")}`} action={<button className="button-primary" onClick={() => navigate("/")}>{t("common.home")}</button>} />;
}

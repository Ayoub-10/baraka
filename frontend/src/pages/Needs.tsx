import { Clock3, Eye, EyeOff, Gift, MapPin, Phone, Plus, Search, ShieldCheck, Mail, Home } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { NeedCard } from "@/components/cards";
import { ContributeModal } from "@/components/ContributeModal";
import { Timeline } from "@/components/Timeline";
import {
  Alert, Arrow, Badge, EmptyState, ErrorBox, Field, Loader, Modal, PageHeader, Pagination, ProgressBar, Select, SuccessCard, Tabs, TextArea, WilayaOptions,
} from "@/components/ui";
import { useI18n } from "@/i18n";
import { ApiError, api, type FieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, CATEGORY_ICON, NEED_TONE, TONE, URGENCIES, URGENCY_TONE } from "@/lib/tones";
import type { Category, Need, NeedListItem, Paginated, Urgency } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Tab = "open" | "mine" | "toValidate" | "all";

function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

/* ------------------------------------------------------------------ */
/* Liste et filtres (FP4)                                             */
/* ------------------------------------------------------------------ */
export function NeedsPage() {
  const { t, relative } = useI18n();
  const { user, isValidatedAssociation } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const canValidate = isValidatedAssociation || user?.role === "admin";
  const tabs: Tab[] = user?.role === "beneficiary" ? ["mine", "open"] : canValidate ? ["open", "toValidate", "all"] : ["open"];
  const tab = (tabs.includes(params.get("tab") as Tab) ? params.get("tab") : tabs[0]) as Tab;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [wilaya, setWilaya] = useState(params.get("wilaya") ?? "");
  const [urgency, setUrgency] = useState(params.get("urgency") ?? "");
  const [page, setPage] = useState(1);
  const search = useDebounced(query);

  useEffect(() => setPage(1), [tab, search, category, wilaya, urgency]);

  const scope = tab === "open" ? { open: true } : tab === "mine" ? { mine: true } : tab === "toValidate" ? { status: "declared" } : {};
  const { data, loading, error, reload } = useApi<Paginated<NeedListItem>>("/needs/", {
    ...scope, search, category, wilaya, urgency, page,
  });
  const [loadedAt, setLoadedAt] = useState(() => new Date().toISOString());
  useEffect(() => { if (data) setLoadedAt(new Date().toISOString()); }, [data]);

  return (
    <div>
      <PageHeader
        eyebrow={t("needs.eyebrow")}
        title={t("needs.title")}
        subtitle={t("needs.subtitle")}
        action={
          user?.role === "beneficiary" ? (
            <button className="button-primary" onClick={() => navigate("/besoins/nouveau")}><Plus size={18} />{t("needs.declare")}</button>
          ) : user?.role === "donor" || user?.role === "association" ? (
            <button className="button-primary" onClick={() => navigate("/dons/nouveau")}><Plus size={18} />{t("needs.publishDonation")}</button>
          ) : null
        }
      />
      {tabs.length > 1 && (
        <div className="mt-6">
          <Tabs value={tab} onChange={(v) => setParams({ tab: v })} options={tabs.map((v) => ({ value: v, label: t(`needs.tabs.${v}`) }))} />
        </div>
      )}
      <div className="card mt-6 flex flex-col gap-3 p-3 lg:flex-row">
        <label className="flex flex-1 items-center gap-3 rounded-2xl bg-canvas px-4">
          <Search size={18} className="text-muted" />
          <input className="h-12 w-full bg-transparent text-sm outline-none" placeholder={t("needs.searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t("common.search")} />
        </label>
        <select className="filter-button" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("common.category")}>
          <option value="">{t("common.category")} · {t("common.all")}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
        </select>
        <select className="filter-button" value={wilaya} onChange={(e) => setWilaya(e.target.value)} aria-label={t("common.wilaya")}>
          <WilayaOptions placeholder={`${t("common.wilaya")} · ${t("common.all")}`} />
        </select>
        <select className="filter-button" value={urgency} onChange={(e) => setUrgency(e.target.value)} aria-label={t("common.urgency")}>
          <option value="">{t("common.urgency")} · {t("common.all")}</option>
          {URGENCIES.map((u) => <option key={u} value={u}>{t(`urgency.${u}`)}</option>)}
        </select>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <p className="text-sm font-bold">{t("needs.verifiedCount", { n: data?.count ?? 0 })}</p>
        <p className="text-xs text-muted">{relative(loadedAt)}</p>
      </div>
      <div className="mt-5">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data && data.results.length === 0 ? (
          <EmptyState text={t("common.empty")} />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{data?.results.map((item) => <NeedCard item={item} key={item.id} />)}</div>
        )}
        {data && <Pagination page={page} count={data.count} onChange={setPage} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Détail d'un besoin                                                 */
/* ------------------------------------------------------------------ */
export function NeedDetailPage() {
  const { id } = useParams();
  const { t, relative } = useI18n();
  const navigate = useNavigate();
  const { data: need, loading, error, reload, setData } = useApi<Need>(`/needs/${id}/`);
  const [version, setVersion] = useState(0);
  const [contributing, setContributing] = useState(false);
  const [contributed, setContributed] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (loading && !need) return <Loader />;
  if (error || !need) return <ErrorBox error={error} onRetry={reload} />;

  const Icon = CATEGORY_ICON[need.category];
  const tone = need.status === "validated" || need.status === "partially_covered" ? URGENCY_TONE[need.urgency] : NEED_TONE[need.status];
  const p = need.permissions;
  const steps = [
    { label: t("status.need.validated"), done: !["declared", "rejected"].includes(need.status) },
    { label: t("status.need.covered"), done: ["covered", "closed"].includes(need.status) },
    { label: t("status.need.closed"), done: need.status === "closed" },
  ];

  const act = async (path: string, body?: unknown, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setActionError("");
    try {
      setData(await api.post<Need>(`/needs/${need.id}/${path}/`, body));
      setVersion((v) => v + 1);
      setRejecting(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button className="link-action mb-6" onClick={() => navigate(-1)}><Arrow size={16} back />{t("needs.backToNeeds")}</button>
      {need.is_hidden && <div className="mb-5"><Alert tone="coral">{t("needs.hiddenBanner")}</Alert></div>}
      {actionError && <div className="mb-5"><Alert tone="coral">{actionError}</Alert></div>}
      <div className="grid gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.75fr)]">
        <section className="card overflow-hidden">
          <div className={`relative flex min-h-56 items-end p-7 ${TONE[tone].soft}`}>
            <div className="absolute end-8 top-8 grid size-20 place-items-center rounded-3xl bg-white/70 text-primary shadow-card"><Icon size={36} /></div>
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={tone} className="bg-white/85">{t(`urgency.${need.urgency}`)}</Badge>
                <Badge tone={NEED_TONE[need.status]} className="bg-white/85">{t(`status.need.${need.status}`)}</Badge>
              </div>
              <p className="eyebrow mt-4">{t(`categories.${need.category}`)}</p>
              <h2 className="mt-2 max-w-2xl font-display text-3xl sm:text-4xl">{need.title}</h2>
            </div>
          </div>
          <div className="p-7">
            <div className="flex flex-wrap gap-5 text-sm text-muted">
              <span className="flex items-center gap-2"><MapPin size={17} />{need.commune}, {need.wilaya_name}</span>
              <span className="flex items-center gap-2"><ShieldCheck size={17} />{need.validator_name ? t("needs.verified") : t("needs.notVerified")}</span>
              <span className="flex items-center gap-2"><Clock3 size={17} />{t("needs.published", { time: relative(need.created_at) })}</span>
            </div>
            {need.status === "rejected" && need.rejection_reason && <div className="mt-6"><Alert tone="coral">{t("needs.rejectedReason", { reason: need.rejection_reason })}</Alert></div>}
            <h3 className="mt-8 text-lg font-extrabold">{t("needs.about")}</h3>
            <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-7 text-muted">{need.description}</p>

            {need.beneficiary_contact && (
              <div className="mt-8 rounded-2xl bg-canvas p-5">
                <p className="text-xs font-bold text-muted">{t("needs.contactBeneficiary")}</p>
                <p className="mt-2 text-sm font-extrabold">{need.beneficiary_contact.name}</p>
                <div className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-2">
                  {(need.contact_phone || need.beneficiary_contact.phone) && <span className="flex items-center gap-2"><Phone size={15} />{need.contact_phone || need.beneficiary_contact.phone}</span>}
                  <span className="flex items-center gap-2"><Mail size={15} />{need.beneficiary_contact.email}</span>
                  {need.address && <span className="flex items-center gap-2 sm:col-span-2"><Home size={15} />{need.address}</span>}
                </div>
                <p className="mt-3 text-[0.68rem] text-muted">{t("common.privateInfo")}</p>
              </div>
            )}

            <h3 className="mt-8 text-lg font-extrabold">{t("needs.steps")}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {steps.map((step, index) => (
                <div className={`rounded-2xl border p-4 ${step.done ? "border-primary/20 bg-mint-soft" : "border-line bg-canvas"}`} key={step.label}>
                  <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${step.done ? "bg-primary text-white" : "bg-white text-muted"}`}>{step.done ? "✓" : index + 1}</span>
                  <p className="mt-3 text-xs font-bold">{step.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-8"><Timeline path={`/needs/${need.id}/history/`} objectType="need" refreshKey={version} /></div>
          </div>
        </section>

        <aside className="card h-fit p-6 xl:sticky xl:top-28">
          <p className="eyebrow">{t("needs.progress")}</p>
          <div className="mt-4 flex items-end justify-between"><b className="text-4xl">{need.progress}%</b><span className="text-xs text-muted">{t("needs.remaining", { n: need.quantity_remaining, unit: need.unit })}</span></div>
          <div className="mt-3"><ProgressBar value={need.progress} tone={tone === "muted" ? "sage" : tone} thick /></div>
          <p className="mt-2 text-xs text-muted">{need.quantity_covered} / {need.quantity} {need.unit}</p>
          {need.validator_name && (
            <div className="mt-6 rounded-2xl bg-canvas p-4">
              <p className="text-xs font-bold text-muted">{t("needs.responsibleAssociation")}</p>
              <p className="mt-2 text-sm font-extrabold">{need.validator_name}</p>
              <span className="mt-2 flex items-center gap-1.5 text-xs text-primary"><ShieldCheck size={14} />{t("needs.identityVerified")}</span>
            </div>
          )}
          <div className="mt-5 space-y-3">
            {contributed ? (
              <div className="rounded-2xl bg-mint-soft p-5 text-center">
                <p className="text-sm font-extrabold">{t("matches.sent")}</p>
                <p className="mt-1 text-xs text-muted">{t("matches.sentText")}</p>
              </div>
            ) : p.can_contribute && need.quantity_remaining > 0 && (
              <button className="button-primary w-full" onClick={() => setContributing(true)}><Gift size={18} />{t("needs.contribute")}</button>
            )}
            {p.can_validate && (
              <div className="grid grid-cols-2 gap-2">
                <button className="button-primary" disabled={busy} onClick={() => act("validate")}><ShieldCheck size={17} />{t("needs.validate")}</button>
                <button className="button-danger" disabled={busy} onClick={() => setRejecting(true)}>{t("needs.reject")}</button>
              </div>
            )}
            {p.can_edit && <button className="button-subtle w-full py-3" onClick={() => navigate(`/besoins/${need.id}/modifier`)}>{t("common.edit")}</button>}
            {p.can_close && <button className="button-subtle w-full py-3" disabled={busy} onClick={() => act("close", {}, t("needs.closeConfirm"))}>{t("needs.closeNeed")}</button>}
            {p.can_moderate && (
              <button className="button-subtle w-full py-3" disabled={busy} onClick={() => act("moderate", { hidden: !need.is_hidden })}>
                {need.is_hidden ? <><Eye size={15} />{t("needs.unhide")}</> : <><EyeOff size={15} />{t("needs.hide")}</>}
              </button>
            )}
          </div>
        </aside>
      </div>

      <ContributeModal open={contributing} onClose={() => setContributing(false)} need={need} onDone={() => { setContributing(false); setContributed(true); }} />
      <Modal open={rejecting} title={t("needs.reject")} onClose={() => setRejecting(false)}>
        <TextArea label={t("needs.rejectReason")} required value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-5 flex justify-end gap-3">
          <button className="button-subtle" onClick={() => setRejecting(false)}>{t("common.cancel")}</button>
          <button className="button-primary bg-coral hover:bg-coral" disabled={busy || !reason.trim()} onClick={() => act("reject", { reason })}>{t("needs.reject")}</button>
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Déclaration / modification d'un besoin (FP2)                       */
/* ------------------------------------------------------------------ */
interface NeedForm {
  title: string;
  category: Category;
  description: string;
  quantity: string;
  unit: string;
  wilaya: string;
  commune: string;
  urgency: Urgency;
  address: string;
  contact_phone: string;
}

export function NeedFormPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const existing = useApi<Need>(id ? `/needs/${id}/` : null);
  const [form, setForm] = useState<NeedForm>({
    title: "", category: "food", description: "", quantity: "", unit: "", wilaya: user?.wilaya ?? "", commune: user?.commune ?? "",
    urgency: "medium", address: "", contact_phone: user?.phone ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Need | null>(null);

  useEffect(() => {
    const n = existing.data;
    if (n) setForm({
      title: n.title, category: n.category, description: n.description, quantity: String(n.quantity), unit: n.unit, wilaya: n.wilaya,
      commune: n.commune, urgency: n.urgency, address: n.address ?? "", contact_phone: n.contact_phone ?? "",
    });
  }, [existing.data]);

  if (id && existing.loading && !existing.data) return <Loader />;
  if (created) {
    return <SuccessCard eyebrow={t("needs.form.success")} title={t("needs.form.successTitle")} text={t("needs.form.successText")}
      action={<button className="button-primary" onClick={() => navigate(`/besoins/${created.id}`)}>{t("needs.form.seeNeed")} <Arrow /></button>} />;
  }

  const set = (key: keyof NeedForm) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    const body = { ...form, quantity: Number(form.quantity), unit: form.unit || "unités" };
    try {
      if (id) {
        await api.patch<Need>(`/needs/${id}/`, body);
        navigate(`/besoins/${id}`);
      } else {
        setCreated(await api.post<Need>("/needs/", body));
      }
    } catch (err) {
      setErrors(err instanceof ApiError ? err.fields : { detail: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card mx-auto max-w-3xl p-6 sm:p-9" onSubmit={submit} noValidate>
      <p className="eyebrow">{t("needs.form.eyebrow")}</p>
      <h2 className="section-title">{t("needs.form.title")}</h2>
      <p className="mt-2 text-sm text-muted">{t("needs.form.subtitle")}</p>
      {errors.detail && <div className="mt-6"><Alert tone="coral">{errors.detail}</Alert></div>}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field className="sm:col-span-2" label={t("needs.form.titleLabel")} required placeholder={t("needs.form.titlePlaceholder")} value={form.title} onChange={set("title")} error={errors.title} />
        <Select label={t("common.category")} required value={form.category} onChange={set("category")} error={errors.category}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
        </Select>
        <Select label={t("common.urgency")} required value={form.urgency} onChange={set("urgency")} error={errors.urgency}>
          {URGENCIES.map((u) => <option key={u} value={u}>{t(`urgency.${u}`)}</option>)}
        </Select>
        <Field label={t("common.quantity")} required type="number" min={1} inputMode="numeric" value={form.quantity} onChange={set("quantity")} error={errors.quantity} />
        <Field label={t("common.unit")} placeholder={t("needs.form.unitPlaceholder")} value={form.unit} onChange={set("unit")} error={errors.unit} />
        <TextArea className="sm:col-span-2" label={t("common.description")} required placeholder={t("needs.form.descriptionPlaceholder")} value={form.description} onChange={set("description")} error={errors.description} />
        <Select label={t("common.wilaya")} required value={form.wilaya} onChange={set("wilaya")} error={errors.wilaya}>
          <WilayaOptions placeholder={t("common.chooseWilaya")} />
        </Select>
        <Field label={t("common.commune")} required value={form.commune} onChange={set("commune")} error={errors.commune} />
        <Field label={`${t("common.address")} (${t("common.optional")})`} placeholder={t("needs.form.addressPlaceholder")} value={form.address} onChange={set("address")} error={errors.address} />
        <Field label={`${t("common.phone")} (${t("common.optional")})`} type="tel" value={form.contact_phone} onChange={set("contact_phone")} error={errors.contact_phone} />
      </div>
      <p className="mt-4 text-xs text-muted">{t("common.privateInfo")}</p>
      <div className="mt-8 flex flex-col-reverse justify-end gap-3 border-t border-line pt-6 sm:flex-row">
        <button type="button" className="button-subtle min-h-11 px-5" onClick={() => navigate(-1)}>{t("common.cancel")}</button>
        <button className="button-primary" type="submit" disabled={busy}><Plus size={18} />{busy ? t("common.saving") : id ? t("common.save") : t("needs.form.submit")}</button>
      </div>
    </form>
  );
}

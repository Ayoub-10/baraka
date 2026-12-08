import { CalendarDays, Clock3, Eye, EyeOff, Gift, Home, Mail, MapPin, Phone, Plus, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { DonationRow } from "@/components/cards";
import { ContributeModal } from "@/components/ContributeModal";
import { MatchList } from "@/components/MatchList";
import { Timeline } from "@/components/Timeline";
import {
  Alert, Arrow, Badge, EmptyState, ErrorBox, Field, Loader, PageHeader, Pagination, ProgressBar, Select, SuccessCard, TextArea, WilayaOptions,
} from "@/components/ui";
import { useI18n } from "@/i18n";
import { ApiError, api, type FieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, CATEGORY_ICON, DONATION_TONE, TONE } from "@/lib/tones";
import type { Availability, Category, Donation, DonationListItem, Match, Paginated } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/* Mes dons (donateur) */
export function MyDonationsPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paginated<DonationListItem>>("/donations/", { mine: true, page });
  return (
    <div>
      <PageHeader eyebrow={t("donations.eyebrow")} title={t("donations.title")}
        action={<button className="button-primary" onClick={() => navigate("/dons/nouveau")}><Plus size={17} />{t("donations.newDonation")}</button>} />
      <div className="mt-8 space-y-4">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data?.results.length === 0 ? (
          <EmptyState text={t("common.empty")} action={<button className="button-primary" onClick={() => navigate("/dons/nouveau")}><Gift size={17} />{t("donations.form.submit")}</button>} />
        ) : data?.results.map((item) => <DonationRow key={item.id} item={item} />)}
      </div>
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
    </div>
  );
}

/* Dons disponibles (bénéficiaires, bénévoles, admin) */
export function BrowseDonationsPage() {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [wilaya, setWilaya] = useState("");
  useEffect(() => setPage(1), [search, category, wilaya]);
  const { data, loading, error, reload } = useApi<Paginated<DonationListItem>>("/donations/", { available: true, search, category, wilaya, page });
  return (
    <div>
      <PageHeader eyebrow={t("donations.browseEyebrow")} title={t("donations.browseTitle")} />
      <div className="card mt-8 flex flex-col gap-3 p-3 lg:flex-row">
        <label className="flex flex-1 items-center gap-3 rounded-2xl bg-canvas px-4">
          <Search size={18} className="text-muted" />
          <input className="h-12 w-full bg-transparent text-sm outline-none" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("common.search")} />
        </label>
        <select className="filter-button" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("common.category")}>
          <option value="">{t("common.category")} · {t("common.all")}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
        </select>
        <select className="filter-button" value={wilaya} onChange={(e) => setWilaya(e.target.value)} aria-label={t("common.wilaya")}>
          <WilayaOptions placeholder={`${t("common.wilaya")} · ${t("common.all")}`} />
        </select>
      </div>
      <div className="mt-6 space-y-4">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data?.results.length === 0 ? <EmptyState text={t("common.empty")} /> : data?.results.map((item) => <DonationRow key={item.id} item={item} />)}
      </div>
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
    </div>
  );
}

/* Détail d'un don */
export function DonationDetailPage() {
  const { id } = useParams();
  const { t, formatDate, relative } = useI18n();
  const navigate = useNavigate();
  const { data: donation, loading, error, reload, setData } = useApi<Donation>(`/donations/${id}/`);
  const matches = useApi<Match[]>(`/donations/${id}/matches/`);
  const [version, setVersion] = useState(0);
  const [proposing, setProposing] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (loading && !donation) return <Loader />;
  if (error || !donation) return <ErrorBox error={error} onRetry={reload} />;
  const Icon = CATEGORY_ICON[donation.category];
  const tone = DONATION_TONE[donation.status];
  const p = donation.permissions;
  const reservedPct = Math.round((donation.quantity_reserved * 100) / donation.quantity);

  const act = async (path: string, body?: unknown, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setActionError("");
    try {
      setData(await api.post<Donation>(`/donations/${donation.id}/${path}/`, body));
      setVersion((v) => v + 1);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button className="link-action mb-6" onClick={() => navigate(-1)}><Arrow size={16} back />{t("common.back")}</button>
      {donation.is_hidden && <div className="mb-5"><Alert tone="coral">{t("needs.hiddenBanner")}</Alert></div>}
      {actionError && <div className="mb-5"><Alert tone="coral">{actionError}</Alert></div>}
      <div className="grid gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.75fr)]">
        <section className="card overflow-hidden">
          <div className={`relative flex min-h-56 items-end p-7 ${TONE[tone].soft}`}>
            {donation.photo
              ? <img src={donation.photo} alt="" className="absolute end-8 top-8 size-24 rounded-3xl object-cover shadow-card" loading="lazy" />
              : <div className="absolute end-8 top-8 grid size-20 place-items-center rounded-3xl bg-white/70 text-primary shadow-card"><Icon size={36} /></div>}
            <div>
              <Badge tone={tone} className="bg-white/85">{t(`status.donation.${donation.status}`)}</Badge>
              <p className="eyebrow mt-4">{t(`categories.${donation.category}`)}</p>
              <h2 className="mt-2 max-w-2xl font-display text-3xl sm:text-4xl">{donation.title}</h2>
            </div>
          </div>
          <div className="p-7">
            <div className="flex flex-wrap gap-5 text-sm text-muted">
              <span className="flex items-center gap-2"><MapPin size={17} />{donation.commune}, {donation.wilaya_name}</span>
              <span className="flex items-center gap-2"><Clock3 size={17} />{t(`availability.${donation.availability}`)}</span>
              {donation.expiry_date && <span className="flex items-center gap-2"><CalendarDays size={17} />{t("donations.expiry", { date: formatDate(donation.expiry_date) })}</span>}
              <span className="flex items-center gap-2"><Clock3 size={17} />{t("needs.published", { time: relative(donation.created_at) })}</span>
            </div>
            <h3 className="mt-8 text-lg font-extrabold">{t("common.description")}</h3>
            <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-7 text-muted">{donation.description}</p>
            {donation.donor_contact && (
              <div className="mt-8 rounded-2xl bg-canvas p-5">
                <p className="text-xs font-bold text-muted">{t("donations.contactDonor")}</p>
                <p className="mt-2 text-sm font-extrabold">{donation.donor_contact.name}</p>
                <div className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-2">
                  {(donation.contact_phone || donation.donor_contact.phone) && <span className="flex items-center gap-2"><Phone size={15} />{donation.contact_phone || donation.donor_contact.phone}</span>}
                  <span className="flex items-center gap-2"><Mail size={15} />{donation.donor_contact.email}</span>
                  {donation.pickup_address && <span className="flex items-center gap-2 sm:col-span-2"><Home size={15} />{t("donations.pickup")} : {donation.pickup_address}</span>}
                </div>
                <p className="mt-3 text-[0.68rem] text-muted">{t("common.privateInfo")}</p>
              </div>
            )}
            {matches.data && matches.data.length > 0 && (
              <div className="mt-8">
                <h3 className="text-lg font-extrabold">{t("nav.matches")}</h3>
                <div className="mt-4"><MatchList items={matches.data} onChange={() => { matches.reload(); reload(); setVersion((v) => v + 1); }} compact /></div>
              </div>
            )}
            <div className="mt-8"><Timeline path={`/donations/${donation.id}/history/`} objectType="donation" refreshKey={version} /></div>
          </div>
        </section>

        <aside className="card h-fit p-6 xl:sticky xl:top-28">
          <p className="eyebrow">{t("common.quantity")}</p>
          <div className="mt-4 flex items-end justify-between"><b className="text-4xl">{donation.quantity}</b><span className="text-xs text-muted">{donation.unit}</span></div>
          <div className="mt-3"><ProgressBar value={reservedPct} tone="amber" thick /></div>
          <p className="mt-2 text-xs text-muted">{t("donations.available", { n: donation.quantity_available, unit: donation.unit })}</p>
          <div className="mt-6 rounded-2xl bg-canvas p-4">
            <p className="text-sm font-extrabold">{donation.donor_name ?? t("donations.anonymousDonor")}</p>
          </div>
          <div className="mt-5 space-y-3">
            {sent ? (
              <div className="rounded-2xl bg-mint-soft p-5 text-center"><p className="text-sm font-extrabold">{t("matches.sent")}</p><p className="mt-1 text-xs text-muted">{t("matches.sentText")}</p></div>
            ) : p.can_propose && <button className="button-primary w-full" onClick={() => setProposing(true)}><Gift size={18} />{t("donations.proposeToNeed")}</button>}
            {p.can_edit && <button className="button-subtle w-full py-3" onClick={() => navigate(`/dons/${donation.id}/modifier`)}>{t("common.edit")}</button>}
            {p.can_cancel && <button className="button-danger w-full py-3" disabled={busy} onClick={() => act("cancel", {}, t("donations.cancelConfirm"))}>{t("donations.cancelDonation")}</button>}
            {p.can_moderate && (
              <button className="button-subtle w-full py-3" disabled={busy} onClick={() => act("moderate", { hidden: !donation.is_hidden })}>
                {donation.is_hidden ? <><Eye size={15} />{t("needs.unhide")}</> : <><EyeOff size={15} />{t("needs.hide")}</>}
              </button>
            )}
          </div>
        </aside>
      </div>
      <ContributeModal open={proposing} onClose={() => setProposing(false)} donation={donation} onDone={() => { setProposing(false); setSent(true); matches.reload(); }} />
    </div>
  );
}

/* Publication / modification d'un don (FP3, RG3) */
interface DonationForm {
  title: string;
  category: Category;
  quantity: string;
  unit: string;
  description: string;
  wilaya: string;
  commune: string;
  expiry_date: string;
  availability: Availability;
  available_until: string;
  pickup_address: string;
  contact_phone: string;
}

export function DonationFormPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const existing = useApi<Donation>(id ? `/donations/${id}/` : null);
  const [form, setForm] = useState<DonationForm>({
    title: "", category: "food", quantity: "", unit: "", description: "", wilaya: user?.wilaya ?? "", commune: user?.commune ?? "",
    expiry_date: "", availability: "now", available_until: "", pickup_address: "", contact_phone: user?.phone ?? "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const d = existing.data;
    if (d) setForm({
      title: d.title, category: d.category, quantity: String(d.quantity), unit: d.unit, description: d.description, wilaya: d.wilaya,
      commune: d.commune, expiry_date: d.expiry_date ?? "", availability: d.availability, available_until: d.available_until ?? "",
      pickup_address: d.pickup_address ?? "", contact_phone: d.contact_phone ?? "",
    });
  }, [existing.data]);

  if (id && existing.loading && !existing.data) return <Loader />;
  if (done) {
    return <SuccessCard eyebrow={t("donations.form.success")} title={t("donations.form.successTitle")} text={t("donations.form.successText")}
      action={<button className="button-primary" onClick={() => navigate("/dons")}>{t("donations.form.seeDonations")} <Arrow /></button>} />;
  }

  const set = (key: keyof DonationForm) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const isFood = form.category === "food";
  const today = new Date().toISOString().slice(0, 10);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrors({});
    if (isFood && !form.expiry_date) {
      setErrors({ expiry_date: t("donations.form.expiryHint") });
      return;
    }
    setBusy(true);
    const body = new FormData();
    Object.entries({ ...form, unit: form.unit || "unités", expiry_date: isFood ? form.expiry_date : "" }).forEach(([key, value]) => {
      if (value !== "" || key === "expiry_date" || key === "available_until") body.append(key, value);
    });
    if (photo) body.append("photo", photo);
    try {
      if (id) {
        await api.patch(`/donations/${id}/`, body);
        navigate(`/dons/${id}`);
      } else {
        await api.post("/donations/", body);
        setDone(true);
      }
    } catch (err) {
      setErrors(err instanceof ApiError ? err.fields : { detail: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card mx-auto max-w-3xl p-6 sm:p-9" onSubmit={submit} noValidate>
      <p className="eyebrow">{t("donations.form.eyebrow")}</p>
      <h2 className="section-title">{t("donations.form.title")}</h2>
      <p className="mt-2 text-sm text-muted">{t("donations.form.subtitle")}</p>
      {errors.detail && <div className="mt-6"><Alert tone="coral">{errors.detail}</Alert></div>}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field className="sm:col-span-2" label={t("donations.form.titleLabel")} required placeholder={t("donations.form.titlePlaceholder")} value={form.title} onChange={set("title")} error={errors.title} />
        <Select label={t("common.category")} required value={form.category} onChange={set("category")} error={errors.category}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
        </Select>
        <div className="grid grid-cols-[1fr_1fr] gap-3">
          <Field label={t("common.quantity")} required type="number" min={1} inputMode="numeric" placeholder={t("donations.form.quantityPlaceholder")} value={form.quantity} onChange={set("quantity")} error={errors.quantity} />
          <Field label={t("common.unit")} placeholder={t("donations.form.unitPlaceholder")} value={form.unit} onChange={set("unit")} error={errors.unit} />
        </div>
        <TextArea className="sm:col-span-2" label={t("common.description")} required placeholder={t("donations.form.descriptionPlaceholder")} value={form.description} onChange={set("description")} error={errors.description} />
        <Select label={t("common.wilaya")} required value={form.wilaya} onChange={set("wilaya")} error={errors.wilaya}>
          <WilayaOptions placeholder={t("common.chooseWilaya")} />
        </Select>
        <Field label={t("common.commune")} required placeholder={t("donations.form.communePlaceholder")} value={form.commune} onChange={set("commune")} error={errors.commune} />
        {isFood && <Field label={t("donations.form.expiryLabel")} type="date" required min={today} value={form.expiry_date} onChange={set("expiry_date")} error={errors.expiry_date} hint={t("donations.form.expiryHint")} />}
        <Select label={t("donations.availabilityLabel")} value={form.availability} onChange={set("availability")} error={errors.availability}>
          {(["now", "this_week", "appointment"] as Availability[]).map((a) => <option key={a} value={a}>{t(`availability.${a}`)}</option>)}
        </Select>
        <Field label={`${t("donations.availableUntil")} (${t("common.optional")})`} type="date" min={today} value={form.available_until} onChange={set("available_until")} error={errors.available_until} />
        <Field label={`${t("donations.form.pickupLabel")} (${t("common.optional")})`} value={form.pickup_address} onChange={set("pickup_address")} error={errors.pickup_address} />
        <Field label={`${t("common.phone")} (${t("common.optional")})`} type="tel" value={form.contact_phone} onChange={set("contact_phone")} error={errors.contact_phone} />
        <label className="sm:col-span-2">
          <span className="form-label">{t("donations.photo")}</span>
          <input type="file" accept="image/*" className="form-control pt-3 text-xs" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          {errors.photo && <span className="form-error">{errors.photo}</span>}
        </label>
      </div>
      <p className="mt-4 text-xs text-muted">{t("common.privateInfo")}</p>
      <div className="mt-8 flex flex-col-reverse justify-end gap-3 border-t border-line pt-6 sm:flex-row">
        <button type="button" className="button-subtle min-h-11 px-5" onClick={() => navigate(-1)}>{t("common.cancel")}</button>
        <button className="button-primary" type="submit" disabled={busy}><Gift size={18} />{busy ? t("common.saving") : id ? t("common.save") : t("donations.form.submit")}</button>
      </div>
    </form>
  );
}

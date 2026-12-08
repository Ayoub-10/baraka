import { CalendarDays, Check, MapPin, Phone, Play, Plus, Truck, UserRound, UsersRound, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ListRow } from "@/components/cards";
import { Timeline } from "@/components/Timeline";
import {
  Alert, Arrow, Badge, EmptyState, ErrorBox, Field, Loader, PageHeader, Pagination, Select, Tabs, TextArea, WilayaOptions,
} from "@/components/ui";
import { useI18n } from "@/i18n";
import { ApiError, api, type FieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { OPERATION_TONE, STAGE_TONE, TONE } from "@/lib/tones";
import type { Match, Operation, OperationStatus, OperationType, Paginated } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/* Liste (« Suivi des opérations » de la maquette) */
export function OperationsPage() {
  const { t, formatDate } = useI18n();
  const navigate = useNavigate();
  const { user, isValidatedAssociation } = useAuth();
  const [status, setStatus] = useState<"" | OperationStatus>("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status]);
  const { data, loading, error, reload } = useApi<Paginated<Operation>>("/operations/", { status, page, ordering: "-scheduled_at" });
  const canPlan = isValidatedAssociation || user?.role === "admin";

  return (
    <div>
      <PageHeader eyebrow={t("operations.eyebrow")} title={t("operations.title")}
        action={canPlan
          ? <button className="button-primary" onClick={() => navigate("/operations/nouvelle")}><Plus size={17} />{t("operations.plan")}</button>
          : <button className="button-primary" onClick={() => navigate("/notifications")}><Plus size={17} />{t("nav.notifications")}</button>} />
      <div className="mt-6">
        <Tabs value={status} onChange={setStatus} options={[
          { value: "", label: t("common.all") },
          ...(["planned", "in_progress", "completed", "cancelled"] as OperationStatus[]).map((s) => ({ value: s, label: t(`status.operation.${s}`) })),
        ]} />
      </div>
      <div className="mt-6 space-y-4">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data?.results.length === 0 ? <EmptyState text={t("common.empty")} /> : data?.results.map((op) => (
          <ListRow key={op.id} tone={OPERATION_TONE[op.status]} icon={Truck}
            title={`${t(`opType.${op.type}`)} · ${op.title}`}
            badge={t(`status.operation.${op.status}`)}
            subtitle={`${t("operations.responsible", { name: op.responsible_name })} · ${op.location}, ${op.wilaya_name}`}
            meta={formatDate(op.scheduled_at, true)}
            to={`/operations/${op.id}`} />
        ))}
      </div>
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
    </div>
  );
}

/* Détail d'une opération (FP6) */
export function OperationDetailPage() {
  const { id } = useParams();
  const { t, formatDate } = useI18n();
  const navigate = useNavigate();
  const { data: op, loading, error, reload, setData } = useApi<Operation>(`/operations/${id}/`);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (loading && !op) return <Loader />;
  if (error || !op) return <ErrorBox error={error} onRetry={reload} />;
  const p = op.permissions;
  const active = op.status === "planned" || op.status === "in_progress";

  const act = async (path: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setActionError("");
    try {
      setData(await api.post<Operation>(`/operations/${op.id}/${path}/`));
      setVersion((v) => v + 1);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button className="link-action mb-6" onClick={() => navigate("/operations")}><Arrow size={16} back />{t("operations.title")}</button>
      {actionError && <div className="mb-5"><Alert tone="coral">{actionError}</Alert></div>}
      <div className="grid gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.75fr)]">
        <section className="card overflow-hidden">
          <div className={`relative p-7 ${TONE[OPERATION_TONE[op.status]].soft}`}>
            <div className="absolute end-8 top-8 grid size-20 place-items-center rounded-3xl bg-white/70 text-primary shadow-card"><Truck size={36} /></div>
            <Badge tone={OPERATION_TONE[op.status]} className="bg-white/85">{t(`status.operation.${op.status}`)}</Badge>
            <p className="eyebrow mt-4">{t(`opType.${op.type}`)}</p>
            <h2 className="mt-2 max-w-xl font-display text-3xl sm:text-4xl">{op.title}</h2>
            <p className="mt-2 text-sm text-muted">{t("operations.organizedBy", { name: op.association_name })}</p>
          </div>
          <div className="p-7">
            <div className="flex flex-wrap gap-5 text-sm text-muted">
              <span className="flex items-center gap-2"><CalendarDays size={17} />{formatDate(op.scheduled_at, true)}</span>
              <span className="flex items-center gap-2"><MapPin size={17} />{op.location}, {op.wilaya_name}</span>
              <span className="flex items-center gap-2"><UserRound size={17} />{t("operations.responsible", { name: op.responsible_name })}</span>
              <span className="flex items-center gap-2"><UsersRound size={17} />{t("operations.volunteers", { n: op.volunteers_count })}{op.max_volunteers ? ` / ${op.max_volunteers}` : ""}</span>
            </div>
            {op.notes && <p className="mt-6 whitespace-pre-line rounded-2xl bg-canvas p-4 text-sm leading-6 text-muted">{op.notes}</p>}

            <h3 className="mt-8 text-lg font-extrabold">{t("operations.items")}</h3>
            <div className="mt-4 space-y-3">
              {op.matches.map((m) => (
                <div key={m.id} className="rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold">{m.quantity} {m.unit}</p>
                    <Badge tone={STAGE_TONE[m.stage]}>{t(`status.stage.${m.stage}`)}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm">
                    <Link className="font-bold text-primary hover:underline" to={`/dons/${m.donation_id}`}>{m.donation_title}</Link>
                    <span className="mx-2 text-muted">→</span>
                    <Link className="font-bold text-primary hover:underline" to={`/besoins/${m.need_id}`}>{m.need_title}</Link>
                  </p>
                  {m.contacts && (
                    <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                      {([["donorSide", m.contacts.donor], ["beneficiarySide", m.contacts.beneficiary]] as const).map(([label, c]) => (
                        <div key={label} className="rounded-xl bg-canvas p-3">
                          <p className="font-bold text-muted">{t(`operations.${label}`)}</p>
                          <p className="mt-1 font-extrabold">{c.name}</p>
                          {c.phone && <p className="mt-1 flex items-center gap-1.5 text-muted"><Phone size={12} />{c.phone}</p>}
                          <p className="mt-1 text-muted">{[c.address, c.commune].filter(Boolean).join(", ")}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {op.matches.some((m) => m.contacts) && <p className="mt-3 text-[0.68rem] text-muted">{t("operations.contacts")}</p>}
            <div className="mt-8"><Timeline path={`/operations/${op.id}/history/`} objectType="operation" refreshKey={version} /></div>
          </div>
        </section>

        <aside className="card h-fit space-y-3 p-6 xl:sticky xl:top-28">
          <p className="eyebrow">{t("common.status")}</p>
          <p className="text-2xl font-extrabold">{t(`status.operation.${op.status}`)}</p>
          {p.can_manage && active && (
            <>
              {op.status === "planned" && <button className="button-subtle w-full py-3" disabled={busy} onClick={() => act("start")}><Play size={15} />{t("operations.start")}</button>}
              <button className="button-primary w-full" disabled={busy} onClick={() => act("complete", t("operations.completeConfirm"))}><Check size={17} />{t("operations.complete")}</button>
              <button className="button-danger w-full py-3" disabled={busy} onClick={() => act("cancel", t("operations.cancelOp") + " ?")}><X size={15} />{t("operations.cancelOp")}</button>
            </>
          )}
          {p.can_join && <button className="button-primary w-full" disabled={busy} onClick={() => act("join")}><UsersRound size={17} />{t("operations.join")}</button>}
          {p.can_leave && <button className="button-subtle w-full py-3" disabled={busy} onClick={() => act("leave")}>{t("operations.leave")}</button>}
        </aside>
      </div>
    </div>
  );
}

/* Planification (association validée, RG4) */
export function OperationFormPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { user, isValidatedAssociation } = useAuth();
  const [type, setType] = useState<OperationType>("collection");
  const [form, setForm] = useState({ title: "", scheduled_at: "", wilaya: user?.wilaya ?? "", location: "", notes: "", max_volunteers: "0" });
  const [selected, setSelected] = useState<number[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const eligible = useApi<Match[]>("/operations/eligible-matches/", { type });
  useEffect(() => setSelected([]), [type]);

  if (!isValidatedAssociation && user?.role !== "admin") return <Alert tone="amber">{t("dashboard.pendingAssociation")}</Alert>;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggle = (matchId: number) => setSelected((s) => (s.includes(matchId) ? s.filter((x) => x !== matchId) : [...s, matchId]));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const op = await api.post<Operation>("/operations/", {
        ...form, type, max_volunteers: Number(form.max_volunteers) || 0, match_ids: selected,
        scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : "",
      });
      navigate(`/operations/${op.id}`);
    } catch (err) {
      setErrors(err instanceof ApiError ? err.fields : { detail: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card mx-auto max-w-3xl p-6 sm:p-9" onSubmit={submit} noValidate>
      <p className="eyebrow">{t("operations.form.eyebrow")}</p>
      <h2 className="section-title">{t("operations.form.title")}</h2>
      <p className="mt-2 text-sm text-muted">{t("operations.form.subtitle")}</p>
      {errors.detail && <div className="mt-6"><Alert tone="coral">{errors.detail}</Alert></div>}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Select label={t("operations.form.type")} required value={type} onChange={(e) => setType(e.target.value as OperationType)} error={errors.type}>
          <option value="collection">{t("opType.collection")}</option>
          <option value="distribution">{t("opType.distribution")}</option>
        </Select>
        <Field label={t("operations.form.scheduledAt")} type="datetime-local" required value={form.scheduled_at} onChange={set("scheduled_at")} error={errors.scheduled_at} />
        <Field className="sm:col-span-2" label={t("operations.form.titleLabel")} required placeholder={t("operations.form.titlePlaceholder")} value={form.title} onChange={set("title")} error={errors.title} />
        <Select label={t("common.wilaya")} required value={form.wilaya} onChange={set("wilaya")} error={errors.wilaya}>
          <WilayaOptions placeholder={t("common.chooseWilaya")} />
        </Select>
        <Field label={t("common.location")} required placeholder={t("operations.form.locationPlaceholder")} value={form.location} onChange={set("location")} error={errors.location} />
        <TextArea className="sm:col-span-2" label={`${t("operations.form.notes")} (${t("common.optional")})`} value={form.notes} onChange={set("notes")} />
        <Field label={t("operations.form.maxVolunteers")} type="number" min={0} value={form.max_volunteers} onChange={set("max_volunteers")} error={errors.max_volunteers} />
      </div>

      <fieldset className="mt-8">
        <legend className="text-sm font-extrabold">{t("operations.form.selectMatches")}</legend>
        <p className="mt-1 text-xs text-muted">{type === "collection" ? t("operations.form.selectHintCollection") : t("operations.form.selectHintDistribution")}</p>
        <div className="mt-4 space-y-2">
          {eligible.loading ? <Loader /> : eligible.data?.length === 0 ? <Alert tone="blue">{t("operations.form.noEligible")}</Alert> : eligible.data?.map((m) => (
            <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-sm ${selected.includes(m.id) ? "border-primary bg-mint-soft" : "border-line"}`}>
              <input type="checkbox" checked={selected.includes(m.id)} onChange={() => toggle(m.id)} className="size-4 accent-[var(--color-primary)]" />
              <span className="min-w-0 flex-1">
                <span className="font-extrabold">{m.quantity} {m.donation.unit}</span> · {m.donation.title} → {m.need.title}
                <span className="block text-xs text-muted">{m.donation.wilaya_name} → {m.need.wilaya_name}</span>
              </span>
              <Badge tone={STAGE_TONE[m.stage]}>{t(`status.stage.${m.stage}`)}</Badge>
            </label>
          ))}
        </div>
        {errors.match_ids && <span className="form-error">{errors.match_ids}</span>}
      </fieldset>

      <div className="mt-8 flex flex-col-reverse justify-end gap-3 border-t border-line pt-6 sm:flex-row">
        <button type="button" className="button-subtle min-h-11 px-5" onClick={() => navigate(-1)}>{t("common.cancel")}</button>
        <button className="button-primary" type="submit" disabled={busy || selected.length === 0}><Truck size={18} />{busy ? t("common.saving") : t("operations.form.submit")}</button>
      </div>
    </form>
  );
}

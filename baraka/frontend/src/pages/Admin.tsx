import { Check, ChevronDown, Download, HeartHandshake, PackageCheck, Search, ShieldCheck, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, Badge, EmptyState, ErrorBox, Loader, Pagination, StatCard, Tabs } from "@/components/ui";
import { useI18n } from "@/i18n";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AdminAssociation, AdminStats, HistoryEntry, Paginated, Role, User } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { wilayaName } from "@/lib/wilayas";

type Tab = "overview" | "associations" | "users" | "history";

/** Espace d'administration (FP9, FP10) : validations, comptes, modération, statistiques. */
export function AdminPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("overview");
  const stats = useApi<AdminStats>("/admin/stats/");

  const exportCsv = () => {
    if (!stats.data) return;
    const rows: string[][] = [["section", "key", "value"]];
    for (const [section, value] of Object.entries(stats.data)) {
      if (Array.isArray(value)) value.forEach((row) => rows.push([section, row.wilaya, String(row.n)]));
      else Object.entries(value).forEach(([k, v]) => rows.push([section, k, String(v)]));
    }
    const blob = new Blob([rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `baraka-rapport-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="rounded-[2rem] bg-ink p-7 text-white sm:p-9">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <span className="badge bg-white/10 text-white"><ShieldCheck size={14} />{t("admin.secure")}</span>
            <h2 className="mt-4 font-display text-4xl">{t("admin.title")}</h2>
            <p className="mt-2 text-sm text-white/60">{t("admin.subtitle")}</p>
          </div>
          <button className="button-primary bg-white text-ink hover:bg-sand" onClick={exportCsv} disabled={!stats.data}><Download size={17} />{t("admin.export")}</button>
        </div>
      </div>
      <div className="mt-6">
        <Tabs value={tab} onChange={setTab} options={(["overview", "associations", "users", "history"] as Tab[]).map((v) => ({
          value: v, label: t(`admin.tabs.${v}`), count: v === "associations" ? stats.data?.totals.associations_pending : undefined,
        }))} />
      </div>
      <div className="mt-6">
        {tab === "overview" && <Overview stats={stats.data} loading={stats.loading} error={stats.error} reload={stats.reload} onReview={() => setTab("associations")} />}
        {tab === "associations" && <Associations onChange={stats.reload} />}
        {tab === "users" && <Users />}
        {tab === "history" && <Journal />}
      </div>
    </div>
  );
}

function Bars({ title, data, label }: { title: string; data: Record<string, number>; label: (key: string) => string }) {
  const { formatNumber } = useI18n();
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return (
    <article className="card p-6">
      <h3 className="text-sm font-extrabold">{title}</h3>
      <div className="mt-4 space-y-3">
        {entries.length === 0 && <p className="text-xs text-muted">—</p>}
        {entries.map(([key, value]) => (
          <div key={key}>
            <div className="flex justify-between text-xs"><span className="font-semibold">{label(key)}</span><b>{formatNumber(value)}</b></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-primary" style={{ width: `${(value * 100) / max}%` }} /></div>
          </div>
        ))}
      </div>
    </article>
  );
}

function Overview({ stats, loading, error, reload, onReview }: { stats: AdminStats | null; loading: boolean; error: Error | null; reload: () => void; onReview: () => void }) {
  const { t, formatNumber } = useI18n();
  const pending = useApi<Paginated<AdminAssociation>>("/auth/admin/associations/", { is_validated: false, page_size: 5 });
  if (loading && !stats) return <Loader />;
  if (error || !stats) return <ErrorBox error={error} onRetry={reload} />;
  const s = stats.totals;
  const validate = async (id: number) => {
    await api.post(`/auth/admin/associations/${id}/validate/`);
    pending.reload();
    reload();
  };
  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={UsersRound} value={formatNumber(s.users)} label={t("dashboard.stats.users")} note={t("dashboard.stats.usersNote", { n: s.users_active })} tone="blue" />
        <StatCard icon={ShieldCheck} value={formatNumber(s.associations_pending)} label={t("dashboard.stats.associationsPending")} note={t("dashboard.stats.associationsPendingNote")} tone="amber" />
        <StatCard icon={HeartHandshake} value={formatNumber(s.needs_active)} label={t("dashboard.stats.needsActive")} note={t("dashboard.stats.needsActiveNote", { n: s.needs_to_validate })} tone="coral" />
        <StatCard icon={PackageCheck} value={formatNumber(s.donations_distributed)} label={t("dashboard.stats.distributed")} note={t("dashboard.stats.distributedNote")} tone="sage" />
      </section>
      <section className="card p-6">
        <div className="flex items-center justify-between">
          <div><p className="eyebrow">{t("admin.moderation")}</p><h2 className="section-title">{t("admin.priority")}</h2></div>
          <button className="filter-button" onClick={onReview}>{t("common.all")} <ChevronDown size={15} /></button>
        </div>
        <div className="mt-5 divide-y divide-line">
          {pending.data?.results.length === 0 && <p className="py-4 text-sm text-muted">{t("common.empty")}</p>}
          {pending.data?.results.map((a) => (
            <div className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center" key={a.id}>
              <div className="grid size-11 place-items-center rounded-2xl bg-mint-soft text-primary"><UsersRound size={20} /></div>
              <div className="flex-1">
                <p className="text-sm font-extrabold">{a.name}</p>
                <p className="mt-1 text-xs text-muted">{a.wilaya_name || "—"} · {a.registration_number ? t("admin.complete") : t("admin.toCheck")}</p>
              </div>
              <button className="button-subtle" onClick={onReview}>{t("admin.examine")}</button>
              <button className="grid size-9 place-items-center rounded-xl bg-primary text-white" onClick={() => validate(a.id)} aria-label={t("admin.validate")}><Check size={16} /></button>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Bars title={t("admin.byStatus")} data={stats.needs_by_status} label={(k) => t(`status.need.${k}`)} />
        <Bars title={t("admin.byCategory")} data={stats.needs_by_category} label={(k) => t(`categories.${k}`)} />
        <Bars title={t("admin.donationsByStatus")} data={stats.donations_by_status} label={(k) => t(`status.donation.${k}`)} />
        <Bars title={t("admin.matchesByStatus")} data={stats.matches_by_status} label={(k) => t(`status.match.${k}`)} />
        <Bars title={t("admin.operationsByStatus")} data={stats.operations_by_status} label={(k) => t(`status.operation.${k}`)} />
        <Bars title={t("admin.usersByRole")} data={stats.users_by_role} label={(k) => t(`roles.${k}`)} />
        <Bars title={t("admin.topWilayas")} data={Object.fromEntries(stats.needs_by_wilaya.map((w) => [w.wilaya, w.n]))} label={(k) => `${k} · ${wilayaName(k)}`} />
      </section>
    </div>
  );
}

function Associations({ onChange }: { onChange: () => void }) {
  const { t, formatDate } = useI18n();
  const [filter, setFilter] = useState<"" | "false" | "true">("false");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter]);
  const { data, loading, error, reload } = useApi<Paginated<AdminAssociation>>("/auth/admin/associations/", { is_validated: filter, page });
  const act = async (id: number, action: "validate" | "revoke") => {
    await api.post(`/auth/admin/associations/${id}/${action}/`);
    reload();
    onChange();
  };
  return (
    <div>
      <Tabs value={filter} onChange={setFilter} options={[
        { value: "false", label: t("admin.pending") }, { value: "true", label: t("admin.validated") }, { value: "", label: t("common.all") },
      ]} />
      <div className="mt-5 space-y-3">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data?.results.length === 0 ? <EmptyState text={t("common.empty")} /> : data?.results.map((a) => (
          <article key={a.id} className="card flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint-soft text-primary"><UsersRound size={20} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-extrabold">{a.name}</p>
                <Badge tone={a.is_validated ? "sage" : "amber"}>{a.is_validated ? t("admin.validated") : t("admin.pending")}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted">{a.email} · {a.phone || "—"} · {a.wilaya_name || "—"} · {a.registration_number || t("admin.toCheck")} · {formatDate(a.created_at)}</p>
              {a.description && <p className="mt-2 text-sm text-muted">{a.description}</p>}
            </div>
            {a.is_validated
              ? <button className="button-danger" onClick={() => act(a.id, "revoke")}>{t("admin.revoke")}</button>
              : <button className="button-primary min-h-0 px-4 py-2 text-xs" onClick={() => act(a.id, "validate")}><Check size={15} />{t("admin.validate")}</button>}
          </article>
        ))}
      </div>
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
    </div>
  );
}

const ROLES: Role[] = ["donor", "beneficiary", "association", "volunteer", "admin"];

function Users() {
  const { t, formatDate } = useI18n();
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  useEffect(() => setPage(1), [search, role]);
  const { data, loading, error: loadError, reload, setData } = useApi<Paginated<User>>("/auth/admin/users/", { search, role, page });
  const update = async (u: User, patch: Partial<User>) => {
    setError("");
    try {
      const next = await api.patch<User>(`/auth/admin/users/${u.id}/`, patch);
      setData((d) => d && { ...d, results: d.results.map((x) => (x.id === u.id ? next : x)) });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    }
  };
  return (
    <div>
      <div className="card flex flex-col gap-3 p-3 sm:flex-row">
        <label className="flex flex-1 items-center gap-3 rounded-2xl bg-canvas px-4">
          <Search size={18} className="text-muted" />
          <input className="h-12 w-full bg-transparent text-sm outline-none" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("common.search")} />
        </label>
        <select className="filter-button" value={role} onChange={(e) => setRole(e.target.value)} aria-label={t("admin.changeRole")}>
          <option value="">{t("admin.changeRole")} · {t("common.all")}</option>
          {ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
        </select>
      </div>
      {error && <div className="mt-4"><Alert tone="coral">{error}</Alert></div>}
      <div className="mt-5">
        <ErrorBox error={loadError} onRetry={reload} />
        {loading && !data ? <Loader /> : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[42rem] text-start text-sm">
              <thead className="text-xs text-muted"><tr className="border-b border-line">
                <th className="p-4 text-start">{t("auth.lastName")}</th><th className="p-4 text-start">{t("admin.changeRole")}</th>
                <th className="p-4 text-start">{t("common.wilaya")}</th><th className="p-4 text-start">{t("common.date")}</th><th className="p-4" />
              </tr></thead>
              <tbody className="divide-y divide-line">
                {data?.results.map((u) => (
                  <tr key={u.id} className={u.is_active ? "" : "opacity-60"}>
                    <td className="p-4"><p className="font-extrabold">{u.display_name}</p><p className="text-xs text-muted">{u.email}</p></td>
                    <td className="p-4">
                      <select className="rounded-xl border border-line bg-canvas px-2 py-1.5 text-xs font-bold" value={u.role} disabled={u.id === me?.id}
                        onChange={(e) => update(u, { role: e.target.value as Role })} aria-label={t("admin.changeRole")}>
                        {ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
                      </select>
                    </td>
                    <td className="p-4 text-xs">{u.wilaya_name || "—"}</td>
                    <td className="p-4 text-xs text-muted">{formatDate(u.date_joined)}</td>
                    <td className="p-4 text-end">
                      {u.id !== me?.id && (u.is_active
                        ? <button className="button-danger" onClick={() => update(u, { is_active: false })}>{t("admin.deactivate")}</button>
                        : <button className="button-subtle" onClick={() => update(u, { is_active: true })}>{t("admin.activate")}</button>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} count={data.count} onChange={setPage} />}
      </div>
    </div>
  );
}

function Journal() {
  const { t, formatDate } = useI18n();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paginated<HistoryEntry>>("/history/", { page });
  const label = (e: HistoryEntry, status: string) =>
    t(`status.${e.object_type === "match" && ["reserved", "collected", "distributed"].includes(status) ? "stage" : e.object_type}.${status}`);
  return (
    <div>
      <Alert tone="blue">{t("admin.journalHint")}</Alert>
      <div className="mt-5">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : (
          <div className="card divide-y divide-line">
            {data?.results.map((e) => (
              <div key={e.id} className="flex flex-col gap-1 p-4 text-sm sm:flex-row sm:items-center sm:gap-4">
                <span className="w-36 shrink-0 text-xs text-muted">{formatDate(e.created_at, true)}</span>
                <span className="flex-1"><b>{t(`admin.objects.${e.object_type}`)} #{e.object_id}</b> · {e.old_status ? `${label(e, e.old_status)} → ` : ""}{label(e, e.new_status)}</span>
                <span className="text-xs text-muted">{e.author_name}{e.comment && ` · ${e.comment}`}</span>
              </div>
            ))}
          </div>
        )}
        {data && <Pagination page={page} count={data.count} onChange={setPage} />}
      </div>
    </div>
  );
}

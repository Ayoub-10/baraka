import { ArrowRight, ChevronLeft, ChevronRight, HeartHandshake, Inbox, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useEffect, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useI18n } from "@/i18n";
import { TONE, type Tone } from "@/lib/tones";
import { WILAYAS } from "@/lib/wilayas";

export function Brand({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div className={`flex items-center gap-3 ${compact ? "max-[359px]:gap-2" : ""}`}>
      <div className={`grid size-11 place-items-center rounded-2xl shadow-soft ${compact ? "max-[359px]:size-9" : ""} ${light ? "bg-white text-primary" : "bg-primary text-white"}`}>
        <HeartHandshake size={23} strokeWidth={2.2} />
      </div>
      <div>
        <div className={`font-display text-[1.65rem] leading-none ${compact ? "max-[359px]:text-xl" : ""} ${light ? "text-white" : "text-ink"}`}>{t("common.appName")}</div>
        <div className={`mt-1 text-[0.62rem] font-bold uppercase tracking-[0.19em] ${compact ? "max-[359px]:hidden" : ""} ${light ? "text-white/60" : "text-muted"}`}>{t("common.tagline")}</div>
      </div>
    </div>
  );
}

/** Flèche qui s'inverse en écriture de droite à gauche. */
export function Arrow({ size = 17, back = false }: { size?: number; back?: boolean }) {
  return <ArrowRight size={size} className={`${back ? "rotate-180" : ""} flip-rtl`} />;
}

export function StatCard({ icon: Icon, value, label, note, tone }: { icon: LucideIcon; value: ReactNode; label: string; note?: string; tone: Tone }) {
  return (
    <article className="card flex items-start gap-4 p-5">
      <div className={`icon-tile ${TONE[tone].tile}`}><Icon size={21} /></div>
      <div>
        <p className="text-2xl font-extrabold tracking-tight">{value}</p>
        <p className="mt-0.5 text-sm font-semibold">{label}</p>
        {note && <p className="mt-2 text-xs text-muted">{note}</p>}
      </div>
    </article>
  );
}

export function Badge({ tone, children, className = "" }: { tone: Tone; children: ReactNode; className?: string }) {
  return <span className={`badge ${TONE[tone].badge} ${className}`}>{children}</span>;
}

export function ProgressBar({ value, tone = "sage", thick = false }: { value: number; tone?: Tone; thick?: boolean }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className={`${thick ? "h-3" : "h-2"} overflow-hidden rounded-full bg-canvas`} role="progressbar" aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${TONE[tone].progress}`} style={{ width: `${width}%` }} />
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-2 max-w-2xl font-display text-3xl sm:text-4xl">{title}</h2>
        {subtitle && <p className="mt-3 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loader({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="grid place-items-center py-16 text-sm text-muted" role="status">
      <span className="size-8 animate-spin rounded-full border-[3px] border-line border-t-primary" />
      <span className="mt-3">{label ?? t("common.loading")}</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <div className="card flex flex-col items-start gap-3 border-coral/30 p-5 sm:flex-row sm:items-center" role="alert">
      <div className="icon-tile bg-coral"><TriangleAlert size={19} /></div>
      <p className="flex-1 text-sm font-semibold">{error.message || t("common.error")}</p>
      {onRetry && <button className="button-subtle" onClick={onRetry}>{t("common.retry")}</button>}
    </div>
  );
}

export function Alert({ tone = "amber", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl p-4 text-sm font-semibold ${TONE[tone].tile}`} role="status">
      <TriangleAlert size={18} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="card grid place-items-center gap-3 p-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-mint-soft text-primary"><Inbox size={24} /></span>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

export function Pagination({ page, count, pageSize = 20, onChange }: { page: number; count: number; pageSize?: number; onChange: (page: number) => void }) {
  const { t } = useI18n();
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-center gap-3" aria-label="pagination">
      <button className="icon-button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t("common.previous")}><ChevronLeft size={18} className="flip-rtl" /></button>
      <span className="text-xs font-bold text-muted">{t("common.pageOf", { page, pages })}</span>
      <button className="icon-button" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={t("common.next")}><ChevronRight size={18} className="flip-rtl" /></button>
    </nav>
  );
}

/* ---------- Formulaires (libellés clairs, erreurs visibles : accessibilité) ---------- */
interface FieldShell {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
}

export function Field({ label, error, hint, className = "", ...props }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={className}>
      <span className="form-label">{label}{props.required && <span className="text-coral"> *</span>}</span>
      <input className="form-control" aria-invalid={Boolean(error)} {...props} />
      {hint && !error && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
      {error && <span className="form-error">{error}</span>}
    </label>
  );
}

export function TextArea({ label, error, hint, className = "", ...props }: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className={className}>
      <span className="form-label">{label}{props.required && <span className="text-coral"> *</span>}</span>
      <textarea className="form-control min-h-28 resize-y py-3" aria-invalid={Boolean(error)} {...props} />
      {hint && !error && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
      {error && <span className="form-error">{error}</span>}
    </label>
  );
}

export function Select({ label, error, hint, className = "", children, ...props }: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={className}>
      <span className="form-label">{label}{props.required && <span className="text-coral"> *</span>}</span>
      <select className="form-control" aria-invalid={Boolean(error)} {...props}>{children}</select>
      {hint && !error && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
      {error && <span className="form-error">{error}</span>}
    </label>
  );
}

export function WilayaOptions({ placeholder }: { placeholder?: string }) {
  return (
    <>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {WILAYAS.map(([code, name]) => <option key={code} value={code}>{code} · {name}</option>)}
    </>
  );
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-end bg-ink/40 p-0 sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 cursor-default" aria-label={t("common.close")} onClick={onClose} />
      <div className="card relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-b-none p-6 sm:rounded-3xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="section-title mt-0">{title}</h2>
          <button className="icon-button shrink-0" onClick={onClose} aria-label={t("common.close")}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SuccessCard({ eyebrow, title, text, action }: { eyebrow: string; title: string; text: string; action: ReactNode }) {
  return (
    <div className="card mx-auto max-w-2xl p-10 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-mint-soft text-primary">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
      </span>
      <p className="eyebrow mt-6">{eyebrow}</p>
      <h2 className="mt-2 font-display text-4xl">{title}</h2>
      <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted">{text}</p>
      <div className="mt-7">{action}</div>
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (value: T) => void }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-line/50 p-1" role="tablist">
      {options.map((option) => (
        <button key={option.value} role="tab" aria-selected={value === option.value} className={`tab ${value === option.value ? "tab-active" : ""}`} onClick={() => onChange(option.value)}>
          {option.label}
          {option.count !== undefined && option.count > 0 && <span className="ms-1.5 rounded-full bg-coral px-1.5 py-0.5 text-[0.6rem] text-white">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function initials(name?: string) {
  return (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
}

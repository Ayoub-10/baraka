import { Check, Lock } from "lucide-react";
import { useI18n } from "@/i18n";
import type { HistoryEntry } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { ErrorBox, Loader } from "./ui";

/** Historique horodaté et non modifiable d'un objet (FP7, RG5). */
export function Timeline({ path, objectType, refreshKey = 0 }: { path: string; objectType: "need" | "donation" | "match" | "operation"; refreshKey?: number }) {
  const { t, formatDate } = useI18n();
  const { data, loading, error, reload } = useApi<HistoryEntry[]>(path, { v: refreshKey });

  return (
    <section>
      <div className="flex items-center gap-2">
        <h3 className="text-lg font-extrabold">{t("history.title")}</h3>
        <Lock size={14} className="text-muted" />
      </div>
      <p className="mt-1 text-xs text-muted">{t("history.subtitle")}</p>
      {loading && !data && <Loader />}
      <ErrorBox error={error} onRetry={reload} />
      {data && data.length === 0 && <p className="mt-4 text-sm text-muted">{t("history.empty")}</p>}
      {data && data.length > 0 && (
        <ol className="relative mt-5 space-y-5 border-s-2 border-line ps-6">
          {data.map((entry) => (
            <li key={entry.id} className="relative">
              <span className="absolute -start-[2.05rem] top-0.5 grid size-6 place-items-center rounded-full bg-primary text-white ring-4 ring-white"><Check size={12} /></span>
              <p className="text-sm font-extrabold">
                {entry.old_status ? t(`status.${entry.object_type === "match" && ["reserved", "collected", "distributed"].includes(entry.new_status) ? "stage" : objectType}.${entry.new_status}`) : `${t("history.created")} · ${t(`status.${objectType}.${entry.new_status}`)}`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {formatDate(entry.created_at, true)} · {entry.author_name === "Système" ? t("common.system") : entry.author_name}
                {entry.author_role && ` (${t(`roles.${entry.author_role}`)})`}
              </p>
              {entry.comment && <p className="mt-1.5 rounded-xl bg-canvas px-3 py-2 text-xs text-muted">{entry.comment}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

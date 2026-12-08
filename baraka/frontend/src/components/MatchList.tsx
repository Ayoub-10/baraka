import { HeartHandshake } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useI18n } from "@/i18n";
import { api } from "@/lib/api";
import { CATEGORY_ICON, MATCH_TONE, STAGE_TONE, TONE } from "@/lib/tones";
import type { Match } from "@/lib/types";
import { Alert, Badge, Modal, TextArea } from "./ui";

/** Liste de mises en relation avec actions accepter / refuser / retirer (FP5). */
export function MatchList({ items, onChange, compact = false }: { items: Match[]; onChange: () => void; compact?: boolean }) {
  const { t, relative } = useI18n();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [refusing, setRefusing] = useState<Match | null>(null);
  const [reason, setReason] = useState("");

  const act = async (match: Match, action: "accept" | "refuse" | "cancel", body?: unknown) => {
    setBusy(match.id);
    setError("");
    try {
      await api.post(`/matches/${match.id}/${action}/`, body);
      setRefusing(null);
      setReason("");
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      {error && <Alert tone="coral">{error}</Alert>}
      {items.map((m) => {
        const Icon = CATEGORY_ICON[m.donation.category] ?? HeartHandshake;
        const tone = MATCH_TONE[m.status];
        return (
          <article key={m.id} className={`${compact ? "rounded-2xl border border-line bg-white" : "card"} flex flex-col gap-4 p-5 sm:flex-row sm:items-center`}>
            <div className={`icon-tile shrink-0 ${TONE[tone].tile}`}><Icon size={20} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-extrabold">{m.quantity} {m.donation.unit}</p>
                <Badge tone={tone}>{t(`status.match.${m.status}`)}</Badge>
                {m.status === "accepted" && <Badge tone={STAGE_TONE[m.stage]}>{t(`status.stage.${m.stage}`)}</Badge>}
              </div>
              <p className="mt-1.5 text-sm">
                <Link className="font-bold text-primary hover:underline" to={`/dons/${m.donation.id}`}>{m.donation.title}</Link>
                <span className="mx-2 text-muted">→</span>
                <Link className="font-bold text-primary hover:underline" to={`/besoins/${m.need.id}`}>{m.need.title}</Link>
              </p>
              <p className="mt-1 text-xs text-muted">
                {m.proposed_by_name ? t("matches.proposedBy", { name: m.proposed_by_name }) : t(`roles.${m.proposed_by_role}`)} · {relative(m.created_at)}
                {m.message && <> · « {m.message} »</>}
                {m.decision_reason && <> · {m.decision_reason}</>}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {m.permissions.can_decide && (
                <>
                  <button className="button-primary min-h-0 px-4 py-2 text-xs" disabled={busy === m.id} onClick={() => act(m, "accept")}>{t("matches.accept")}</button>
                  <button className="button-danger" disabled={busy === m.id} onClick={() => setRefusing(m)}>{t("matches.refuse")}</button>
                </>
              )}
              {m.permissions.can_cancel && <button className="button-subtle" disabled={busy === m.id} onClick={() => act(m, "cancel")}>{t("matches.cancel")}</button>}
            </div>
          </article>
        );
      })}
      <Modal open={Boolean(refusing)} title={t("matches.refuse")} onClose={() => setRefusing(null)}>
        <TextArea label={t("matches.refuseReason")} value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-5 flex justify-end gap-3">
          <button className="button-subtle" onClick={() => setRefusing(null)}>{t("common.cancel")}</button>
          <button className="button-primary bg-coral hover:bg-coral" disabled={busy !== null} onClick={() => refusing && act(refusing, "refuse", { reason })}>{t("matches.refuse")}</button>
        </div>
      </Modal>
    </div>
  );
}

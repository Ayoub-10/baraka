import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Donation, DonationListItem, Need, NeedListItem, Paginated } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { Alert, Field, Loader, Modal, TextArea } from "./ui";

type Props =
  | { open: boolean; onClose: () => void; onDone: () => void; need: Need; donation?: undefined }
  | { open: boolean; onClose: () => void; onDone: () => void; donation: Donation; need?: undefined };

/**
 * Proposition de mise en relation (FP5) :
 * - depuis un besoin : on choisit un don disponible de la même catégorie ;
 * - depuis un don : on choisit un besoin ouvert de la même catégorie.
 */
export function ContributeModal(props: Props) {
  const { open, onClose, onDone, need, donation } = props;
  const { t } = useI18n();
  const { user } = useAuth();
  const fromNeed = Boolean(need);
  const category = need?.category ?? donation?.category;
  const mineOnly = fromNeed ? user?.role === "donor" : user?.role === "beneficiary";

  const donations = useApi<Paginated<DonationListItem>>(open && fromNeed ? "/donations/" : null, {
    available: true, category, mine: mineOnly || undefined, page_size: 50,
  });
  const needs = useApi<Paginated<NeedListItem>>(open && !fromNeed ? "/needs/" : null, {
    open: true, category, mine: mineOnly || undefined, page_size: 50,
  });

  const options = fromNeed
    ? (donations.data?.results ?? []).map((d) => ({ id: d.id, label: `${d.title} · ${d.commune}`, max: d.quantity_available, unit: d.unit }))
    : (needs.data?.results ?? []).map((n) => ({ id: n.id, label: `${n.title} · ${n.commune}`, max: n.quantity_remaining, unit: n.unit }));
  const loading = fromNeed ? donations.loading : needs.loading;

  const [selected, setSelected] = useState<number | null>(null);
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const current = options.find((o) => o.id === selected);
  const otherMax = fromNeed ? need!.quantity_remaining : donation!.quantity_available;
  const max = current ? Math.min(current.max, otherMax) : otherMax;

  useEffect(() => {
    if (!selected && options.length) setSelected(options[0].id);
  }, [options, selected]);
  useEffect(() => {
    if (current) setQuantity(String(Math.min(current.max, otherMax)));
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await api.post("/matches/", {
        donation: fromNeed ? selected : donation!.id,
        need: fromNeed ? need!.id : selected,
        quantity: Number(quantity),
        message,
      });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title={t("matches.proposeTitle")} onClose={onClose}>
      {loading ? <Loader /> : options.length === 0 ? (
        <Alert tone="blue">{fromNeed ? t("matches.noDonations") : t("matches.noNeeds")}</Alert>
      ) : (
        <div className="space-y-5">
          {error && <Alert tone="coral">{error}</Alert>}
          <fieldset>
            <legend className="form-label">{fromNeed ? t("matches.chooseDonation") : t("matches.chooseNeed")}</legend>
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {options.map((o) => (
                <label key={o.id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-sm ${selected === o.id ? "border-primary bg-mint-soft" : "border-line"}`}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="option" checked={selected === o.id} onChange={() => setSelected(o.id)} className="accent-[var(--color-primary)]" />
                    <span className="font-bold">{o.label}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{o.max} {o.unit}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field label={t("common.quantity")} type="number" min={1} max={max} value={quantity} onChange={(e) => setQuantity(e.target.value)} hint={t("matches.maxQuantity", { n: max })} />
          <TextArea label={t("matches.message")} value={message} maxLength={255} onChange={(e) => setMessage(e.target.value)} />
          <div className="flex justify-end gap-3">
            <button className="button-subtle" onClick={onClose}>{t("common.cancel")}</button>
            <button className="button-primary" disabled={busy || !selected || Number(quantity) < 1 || Number(quantity) > max} onClick={submit}><Send size={17} className="flip-rtl" />{t("matches.send")}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

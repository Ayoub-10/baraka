import { useEffect, useState } from "react";
import { MatchList } from "@/components/MatchList";
import { EmptyState, ErrorBox, Loader, PageHeader, Pagination, Tabs } from "@/components/ui";
import { useI18n } from "@/i18n";
import type { Match, Paginated } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Box = "incoming" | "outgoing" | "all";

export function MatchesPage() {
  const { t } = useI18n();
  const [box, setBox] = useState<Box>("incoming");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [box]);
  const { data, loading, error, reload } = useApi<Paginated<Match>>("/matches/", { box: box === "all" ? undefined : box, page });
  const incoming = useApi<Paginated<Match>>("/matches/", { box: "incoming", page_size: 1 });

  return (
    <div>
      <PageHeader eyebrow={t("matches.eyebrow")} title={t("matches.title")} subtitle={t("matches.subtitle")} />
      <div className="mt-6">
        <Tabs value={box} onChange={setBox} options={[
          { value: "incoming", label: t("matches.tabs.incoming"), count: incoming.data?.count },
          { value: "outgoing", label: t("matches.tabs.outgoing") },
          { value: "all", label: t("matches.tabs.all") },
        ]} />
      </div>
      <div className="mt-6">
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loader /> : data?.results.length === 0 ? (
          <EmptyState text={box === "incoming" ? t("matches.emptyIncoming") : t("common.empty")} />
        ) : data && <MatchList items={data.results} onChange={() => { reload(); incoming.reload(); }} />}
        {data && <Pagination page={page} count={data.count} onChange={setPage} />}
      </div>
    </div>
  );
}

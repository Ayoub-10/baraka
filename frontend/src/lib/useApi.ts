import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "./api";

type Query = Parameters<typeof api.get>[1];

/** Charge une ressource de l'API et expose son état (chargement, erreur, rechargement). */
export function useApi<T>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const key = path ? `${path}|${JSON.stringify(query ?? {})}` : null;
  const latest = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await api.get<T>(path, query);
      if (id === latest.current) setData(result);
    } catch (err) {
      if (id === latest.current) setError(err as Error);
    } finally {
      if (id === latest.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, error, loading, reload: load, setData };
}

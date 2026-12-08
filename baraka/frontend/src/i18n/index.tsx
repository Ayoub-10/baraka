import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang } from "@/lib/types";
import { ar } from "./ar";
import { en } from "./en";
import { fr, type Dict } from "./fr";

const DICTS: Record<Lang, Dict> = { fr, en, ar };
const LOCALES: Record<Lang, string> = { fr: "fr-DZ", en: "en-GB", ar: "ar-DZ" };
const STORAGE_KEY = "baraka.lang";

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "ar", label: "العربية" },
];

type Params = Record<string, string | number | null | undefined>;

interface I18n {
  lang: Lang;
  locale: string;
  setLang: (lang: Lang) => void;
  t: (key: string, params?: Params) => string;
  tl: (key: string) => string[];
  formatDate: (iso?: string | null, withTime?: boolean) => string;
  formatNumber: (n: number) => string;
  relative: (iso: string) => string;
}

const I18nContext = createContext<I18n | null>(null);

function lookup(dict: Dict, key: string): unknown {
  return key.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined), dict);
}

function interpolate(text: string, params?: Params) {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, name) => (params[name] ?? "").toString());
}

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
    if (saved && saved in DICTS) return saved;
  } catch {
    /* ignore */
  }
  const nav = navigator.language?.slice(0, 2);
  return nav === "ar" || nav === "en" ? nav : "fr";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);

  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang];
    const locale = LOCALES[lang];
    const t = (key: string, params?: Params) => {
      const found = lookup(dict, key) ?? lookup(fr, key);
      return typeof found === "string" ? interpolate(found, params) : key;
    };
    const tl = (key: string) => {
      const found = lookup(dict, key) ?? lookup(fr, key);
      return Array.isArray(found) ? (found as string[]) : [key, ""];
    };
    const dateFmt = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "long", year: "numeric" });
    const dateTimeFmt = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    const numberFmt = new Intl.NumberFormat(locale);
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    return {
      lang,
      locale,
      setLang,
      t,
      tl,
      formatDate: (iso, withTime = false) => (iso ? (withTime ? dateTimeFmt : dateFmt).format(new Date(iso)) : ""),
      formatNumber: (n) => numberFmt.format(n),
      relative: (iso) => {
        const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
        const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
        for (const [unit, size] of units) {
          if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
        }
        return rtf.format(Math.round(seconds), "second");
      },
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n doit être utilisé dans <I18nProvider>");
  return ctx;
}

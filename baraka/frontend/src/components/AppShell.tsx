import {
  Bell, ChevronDown, CircleHelp, Coins, Compass, Gift, Handshake, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, Truck, UsersRound, X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { LANGUAGES, useI18n } from "@/i18n";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Lang, Role, Summary } from "@/lib/types";
import { Brand, initials } from "./ui";

interface NavEntry {
  to: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
  end?: boolean;
}

const MAIN_NAV: NavEntry[] = [
  { to: "/", label: "nav.overview", icon: LayoutDashboard, end: true },
  { to: "/besoins", label: "nav.needs", icon: Compass },
  { to: "/dons", label: "nav.myDonations", icon: Gift, roles: ["donor", "association"] },
  { to: "/dons/explorer", label: "nav.donations", icon: Gift, roles: ["beneficiary", "volunteer", "admin"] },
  { to: "/mises-en-relation", label: "nav.matches", icon: Handshake, roles: ["donor", "beneficiary", "association", "admin"] },
  { to: "/operations", label: "nav.operations", icon: Truck },
  { to: "/communaute", label: "nav.community", icon: UsersRound },
];

const TITLES: [RegExp, string][] = [
  [/^\/$/, "titles.hello"],
  [/^\/besoins\/nouveau$/, "titles.newNeed"],
  [/^\/besoins\/\d+\/modifier$/, "titles.editNeed"],
  [/^\/besoins\/\d+$/, "titles.needDetail"],
  [/^\/besoins$/, "titles.needs"],
  [/^\/dons\/nouveau$/, "titles.newDonation"],
  [/^\/dons\/explorer$/, "titles.donations"],
  [/^\/dons\/\d+\/modifier$/, "titles.editDonation"],
  [/^\/dons\/\d+$/, "titles.donationDetail"],
  [/^\/dons$/, "titles.myDonations"],
  [/^\/mises-en-relation$/, "titles.matches"],
  [/^\/operations\/nouvelle$/, "titles.newOperation"],
  [/^\/operations\/\d+$/, "titles.operationDetail"],
  [/^\/operations$/, "titles.operations"],
  [/^\/notifications$/, "titles.notifications"],
  [/^\/communaute$/, "titles.community"],
  [/^\/jetons$/, "titles.tokens"],
  [/^\/compte$/, "titles.account"],
  [/^\/admin$/, "titles.admin"],
];

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopNav, setDesktopNav] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [points, setPoints] = useState<number | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { t, lang, setLang, formatNumber } = useI18n();
  const { user, logout, updateUser } = useAuth();

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktopNav(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  // Compteur de notifications non lues + solde de jetons (rafraîchis régulièrement).
  useEffect(() => {
    let alive = true;
    const load = () => {
      api.get<{ count: number }>("/notifications/unread-count/").then((r) => alive && setUnread(r.count)).catch(() => {});
      api.get<Summary>("/me/summary/").then((s) => alive && setPoints(s.impact.points)).catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [location.pathname]);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  if (!user) return null;
  const titleKey = TITLES.find(([re]) => re.test(location.pathname))?.[1];
  const nav = MAIN_NAV.filter((entry) => !entry.roles || entry.roles.includes(user.role)).map((entry) =>
    entry.to === "/besoins" && user.role === "beneficiary" ? { ...entry, label: "nav.myNeeds" } : entry,
  );

  const changeLang = (next: Lang) => {
    setLang(next);
    void updateUser({ language: next }).catch(() => {});
  };

  const link = ({ isActive }: { isActive: boolean }) => `nav-item ${isActive ? "nav-item-active" : ""}`;
  const mobileNavHidden = !desktopNav && !mobileOpen;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {mobileOpen && <button className="fixed inset-0 z-40 bg-ink/40 lg:hidden" aria-label={t("nav.closeMenu")} onClick={() => setMobileOpen(false)} />}
      <aside aria-hidden={mobileNavHidden} inert={mobileNavHidden} className={`fixed inset-y-0 start-0 z-50 flex w-[17.5rem] flex-col overflow-y-auto border-e border-line bg-white p-5 transition-transform duration-300 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full"}`}>
        <div className="flex items-center justify-between px-2 py-3">
          <Brand />
          <button className="icon-button lg:hidden" aria-label={t("nav.closeMenu")} onClick={() => setMobileOpen(false)}><X size={19} /></button>
        </div>
        <nav className="mt-8 space-y-1.5" aria-label={t("nav.mainMenu")}>
          <p className="eyebrow px-3 pb-2">{t("nav.mainMenu")}</p>
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end ?? to === "/dons"} className={link}>
              <Icon size={19} />
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>
        <nav className="mt-7 space-y-1.5" aria-label={t("nav.mySpace")}>
          <p className="eyebrow px-3 pb-2">{t("nav.mySpace")}</p>
          <NavLink to="/jetons" className={link}><Coins size={19} />{t("nav.tokens")}</NavLink>
          <NavLink to="/compte" className={link}><Settings size={19} />{t("nav.settings")}</NavLink>
          {user.role === "admin" && <NavLink to="/admin" className={link}><ShieldCheck size={19} />{t("nav.admin")}</NavLink>}
        </nav>
        <div className="mt-auto pt-6">
          <div className="rounded-3xl bg-primary-deep p-4 text-white">
            <div className="flex items-center justify-between">
              <span className="grid size-9 place-items-center rounded-xl bg-white/10"><CircleHelp size={18} /></span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider">{t("nav.helpBadge")}</span>
            </div>
            <p className="mt-4 text-sm font-bold">{t("nav.helpTitle")}</p>
            <p className="mt-1 text-xs leading-5 text-white/65">{t("nav.helpText")}</p>
          </div>
        </div>
      </aside>

      <div className="lg:ps-[17.5rem]">
        <header className="sticky top-0 z-30 flex h-[5.25rem] items-center justify-between gap-3 border-b border-line/80 bg-canvas/90 px-5 backdrop-blur-xl sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="icon-button shrink-0 lg:hidden" aria-label={t("nav.openMenu")} onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-extrabold tracking-tight sm:text-2xl">{titleKey ? t(titleKey, { name: user.first_name || user.display_name }) : t("common.appName")}</h1>
              {location.pathname === "/" && <p className="mt-1 hidden text-sm text-muted sm:block">{t("titles.subtitle")}</p>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button className="token-pill" onClick={() => navigate("/jetons")}>
              <Coins size={17} /><b>{points === null ? "…" : formatNumber(points)}</b><span>{t("nav.tokensUnit")}</span>
            </button>
            <NavLink to="/notifications" className="icon-button relative" aria-label={t("nav.notifications")}>
              <Bell size={20} />
              {unread > 0 && <span className="absolute end-2 top-2 size-2 rounded-full bg-coral ring-2 ring-white" />}
            </NavLink>
            <div className="relative">
              <button className="flex items-center gap-2 rounded-full p-1 pe-2 transition hover:bg-white" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-haspopup="menu">
                <div className="grid size-9 place-items-center rounded-full bg-sand font-display text-primary">{initials(user.display_name)}</div>
                <ChevronDown className="hidden text-muted sm:block" size={16} />
              </button>
              {menuOpen && (
                <div className="card absolute end-0 top-12 z-50 w-64 p-2" role="menu">
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-extrabold">{user.display_name}</p>
                    <p className="truncate text-xs text-muted">{t(`roles.${user.role}`)} · {user.email}</p>
                  </div>
                  <div className="my-1 border-t border-line" />
                  <p className="px-3 pb-1 pt-2 text-[0.65rem] font-bold uppercase tracking-wider text-muted">{t("common.language")}</p>
                  <div className="grid grid-cols-3 gap-1 px-2 pb-2">
                    {LANGUAGES.map((l) => (
                      <button key={l.code} className={`rounded-xl px-2 py-2 text-xs font-bold ${lang === l.code ? "bg-mint-soft text-primary" : "hover:bg-canvas"}`} onClick={() => changeLang(l.code)}>{l.label}</button>
                    ))}
                  </div>
                  <div className="my-1 border-t border-line" />
                  <button className="nav-item w-full" role="menuitem" onClick={() => navigate("/compte")}><Settings size={17} />{t("nav.settings")}</button>
                  <button className="nav-item w-full text-coral hover:text-coral" role="menuitem" onClick={() => { logout(); navigate("/"); }}><LogOut size={17} className="flip-rtl" />{t("common.logout")}</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[95rem] p-5 sm:p-8"><Outlet /></main>
      </div>
    </div>
  );
}

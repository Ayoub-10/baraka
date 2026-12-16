import { Building2, Check, Gift, HandHeart, HeartHandshake, UsersRound, type LucideIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { Alert, Brand, Field, Select, TextArea, WilayaOptions } from "@/components/ui";
import { LANGUAGES, useI18n } from "@/i18n";
import { ApiError, type FieldErrors } from "@/lib/api";
import { useAuth, type RegisterPayload } from "@/lib/auth";

function AuthLayout({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1fr_1.1fr]">
      <aside className="auth-panel relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col">
        <Link to="/" aria-label={t("common.home")}><Brand light /></Link>
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-5xl leading-tight">{t("auth.heroTitle")}</h2>
          <p className="mt-5 text-base leading-7 text-white/70">{t("auth.heroText")}</p>
          <ul className="mt-8 space-y-3 text-sm font-bold">
            {["auth.heroPoint1", "auth.heroPoint2", "auth.heroPoint3"].map((key) => (
              <li key={key} className="flex items-center gap-3"><span className="grid size-7 place-items-center rounded-full bg-white/10"><Check size={14} /></span>{t(key)}</li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="flex flex-col p-5 sm:p-10">
        <div className="flex items-center justify-between">
          <Link className="lg:hidden" to="/" aria-label={t("common.home")}><Brand /></Link>
          <label className="ms-auto sm:hidden">
            <span className="sr-only">{t("common.language")}</span>
            <select
              aria-label={t("common.language")}
              value={lang}
              onChange={(event) => {
                const language = LANGUAGES.find((l) => l.code === event.target.value);
                if (language) setLang(language.code);
              }}
              className="h-10 w-[3.6rem] rounded-xl border border-line bg-white px-2 text-xs font-extrabold text-primary"
            >
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
            </select>
          </label>
          <div className="ms-auto hidden gap-1 rounded-2xl bg-white p-1 shadow-card sm:flex">
            {LANGUAGES.map((l) => (
              <button key={l.code} className={`tab ${lang === l.code ? "tab-active bg-mint-soft" : ""}`} onClick={() => setLang(l.code)}>{l.label}</button>
            ))}
          </div>
        </div>
        <div className="mx-auto my-auto w-full max-w-xl py-10">{children}</div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { t } = useI18n();
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  if (user) return <Navigate to={from} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form className="card p-7 sm:p-9" onSubmit={submit}>
        <p className="eyebrow">{t("common.appName")}</p>
        <h1 className="mt-2 font-display text-4xl">{t("auth.loginTitle")}</h1>
        <p className="mt-3 text-sm text-muted">{t("auth.loginSubtitle")}</p>
        {error && <div className="mt-6"><Alert tone="coral">{error}</Alert></div>}
        <div className="mt-7 space-y-5">
          <Field label={t("common.email")} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label={t("auth.password")} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="button-primary mt-7 w-full" disabled={busy}>{busy ? t("auth.loggingIn") : t("auth.login")}</button>
        <p className="mt-6 text-center text-sm text-muted">
          {t("auth.noAccount")} <Link className="font-extrabold text-primary hover:underline" to="/inscription">{t("auth.register")}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

const ROLE_CARDS: { role: RegisterPayload["role"]; icon: LucideIcon }[] = [
  { role: "donor", icon: Gift },
  { role: "beneficiary", icon: HandHeart },
  { role: "association", icon: Building2 },
  { role: "volunteer", icon: UsersRound },
];

export function RegisterPage() {
  const { t, lang } = useI18n();
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Rôle présélectionné depuis la page d'accueil (cartes « Pour qui ? »).
  const presetRole = (location.state as { role?: RegisterPayload["role"] } | null)?.role;
  const initialRole = ROLE_CARDS.some((c) => c.role === presetRole) ? presetRole! : "donor";
  const [form, setForm] = useState<RegisterPayload>({
    email: "", password: "", first_name: "", last_name: "", role: initialRole, phone: "", wilaya: "", commune: "",
    association_name: "", registration_number: "", association_description: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (key: keyof RegisterPayload) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await register({ ...form, language: lang });
      navigate("/", { replace: true });
    } catch (err) {
      setErrors(err instanceof ApiError ? err.fields : { detail: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form className="card p-7 sm:p-9" onSubmit={submit} noValidate>
        <p className="eyebrow">{t("auth.register")}</p>
        <h1 className="mt-2 font-display text-4xl">{t("auth.registerTitle")}</h1>
        <p className="mt-3 text-sm text-muted">{t("auth.registerSubtitle")}</p>
        {errors.detail && <div className="mt-6"><Alert tone="coral">{errors.detail}</Alert></div>}

        <fieldset className="mt-7">
          <legend className="form-label">{t("auth.chooseRole")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_CARDS.map(({ role, icon: Icon }) => {
              const active = form.role === role;
              return (
                <button type="button" key={role} onClick={() => setForm((f) => ({ ...f, role }))} aria-pressed={active}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-start transition ${active ? "border-primary bg-mint-soft ring-2 ring-primary/10" : "border-line hover:border-muted"}`}>
                  <span className={`icon-tile shrink-0 ${active ? "bg-primary text-white" : "bg-sage"}`}><Icon size={19} /></span>
                  <span>
                    <span className="block text-sm font-extrabold">{t(`roles.${role}`)}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted">{t(`auth.roleHint.${role}`)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {errors.role && <span className="form-error">{errors.role}</span>}
        </fieldset>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field label={t("auth.firstName")} required autoComplete="given-name" value={form.first_name} onChange={set("first_name")} error={errors.first_name} />
          <Field label={t("auth.lastName")} required autoComplete="family-name" value={form.last_name} onChange={set("last_name")} error={errors.last_name} />
          <Field className="sm:col-span-2" label={t("common.email")} type="email" required autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} />
          <Field className="sm:col-span-2" label={t("auth.password")} type="password" required autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} hint={t("auth.passwordHint")} />
          <Field label={`${t("common.phone")} (${t("common.optional")})`} type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} error={errors.phone} />
          <Select label={t("common.wilaya")} value={form.wilaya} onChange={set("wilaya")} error={errors.wilaya}>
            <WilayaOptions placeholder={t("common.chooseWilaya")} />
          </Select>
          {form.role === "association" && (
            <>
              <div className="sm:col-span-2"><Alert tone="blue">{t("auth.associationNotice")}</Alert></div>
              <Field label={t("auth.associationName")} required value={form.association_name} onChange={set("association_name")} error={errors.association_name} />
              <Field label={t("auth.registrationNumber")} value={form.registration_number} onChange={set("registration_number")} error={errors.registration_number} />
              <TextArea className="sm:col-span-2" label={t("auth.associationDescription")} value={form.association_description} onChange={set("association_description")} />
            </>
          )}
        </div>
        <button className="button-primary mt-8 w-full" disabled={busy}><HeartHandshake size={18} />{busy ? t("common.saving") : t("auth.createAccount")}</button>
        <p className="mt-6 text-center text-sm text-muted">
          {t("auth.haveAccount")} <Link className="font-extrabold text-primary hover:underline" to="/connexion">{t("auth.login")}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

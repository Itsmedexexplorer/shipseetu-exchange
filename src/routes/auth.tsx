import { createFileRoute, Link, useHydrated, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, Square, UserRound, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AppearanceControl } from "@/components/shilp/AppearanceControl";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  endGuestPreview,
  guestPreviewEnabled,
  startGuestPreview,
} from "@/lib/guest-preview.functions";
import { useShilp } from "@/lib/shilp-store";
import "./auth-screen.css";

const redirectBase = "https://shilpsetu.invalid";
const googleReturnKey = "shilpsetu.google-return";
const googleReturnLifetime = 15 * 60_000;

function localReturnPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined;
  if (!URL.canParse(value, redirectBase)) return undefined;
  const url = new URL(value, redirectBase);
  if (url.origin !== redirectBase || url.pathname.replace(/\/+$/, "") === "/auth") return undefined;
  return url.pathname + url.search + url.hash;
}

function googleReturnPath() {
  try {
    const pending = JSON.parse(sessionStorage.getItem(googleReturnKey) ?? "null");
    if (pending && typeof pending.expires === "number" && pending.expires > Date.now()) {
      return localReturnPath(pending.path);
    }
    sessionStorage.removeItem(googleReturnKey);
  } catch {
    // Sign-in still works if browser storage is unavailable.
  }
  return undefined;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => {
    const next = localReturnPath(search["next"]);
    return next ? { next } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in · ShilpSetu" },
      { name: "description", content: "Sign in to ShilpSetu with email or Google." },
    ],
  }),
  component: AuthScreen,
});

const googleIcon = (
  <svg
    aria-hidden="true"
    width="18"
    height="18"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

const copy = {
  en: {
    title: "Welcome",
    email: "Email",
    password: "Password",
    passwordHelp: "At least 8 characters",
    signIn: "Sign in",
    signUp: "Create account",
    google: "Continue with Google",
    checkEmail: "Check your email",
    checkEmailHelp: "Open the confirmation link we sent, then come back to sign in.",
    back: "Back to sign in",
    guide: "Hear instructions",
    stop: "Stop instructions",
    audioUnavailable: "Audio could not play. Use the field labels to continue.",
    emailError: "Check your email and password. New here? Select Create account.",
    emailUnconfirmed: "Open the confirmation link in your email before signing in.",
    emailRateLimited: "Too many attempts. Wait a moment and try again.",
    signupError: "We couldn’t create your account. Check your details and try again.",
    signupEmailUnavailable:
      "We couldn’t send a confirmation email to this address. Ask the ShilpSetu team for access.",
    googleError: "Google sign-in couldn’t start. Try again or use another sign-in method.",
    googleReturnError: "Google sign-in couldn’t finish. Try again or sign in with email.",
    networkError: "We couldn’t connect. Check your internet connection and try again.",
    authUnavailable: "Account sign-in requires Supabase configuration.",
    previewHeading: "Try ShilpSetu",
    previewBody: "Explore listings, inventory and buyer replies with sample data in this tab.",
    waiting: "Please wait…",
    browse: "Browse marketplace",
    guest: "Continue as guest",
    guestError: "Guest preview is available on localhost.",
  },
  hi: {
    title: "स्वागत है",
    email: "ईमेल",
    password: "पासवर्ड",
    passwordHelp: "कम से कम 8 अक्षर",
    signIn: "साइन इन करें",
    signUp: "खाता बनाएँ",
    google: "Google से जारी रखें",
    checkEmail: "अपना ईमेल देखें",
    checkEmailHelp: "भेजा गया पुष्टि लिंक खोलें, फिर साइन इन करने के लिए यहाँ लौटें।",
    back: "साइन इन पर लौटें",
    guide: "निर्देश सुनें",
    stop: "निर्देश रोकें",
    audioUnavailable: "ऑडियो नहीं चल सका। खाने में दिए निर्देश पढ़ें।",
    emailError: "अपना ईमेल और पासवर्ड जाँचें। पहली बार आए हैं? खाता बनाएँ चुनें।",
    emailUnconfirmed: "साइन इन करने से पहले अपने ईमेल में पुष्टि लिंक खोलें।",
    emailRateLimited: "कई बार कोशिश हुई है। थोड़ी देर बाद फिर कोशिश करें।",
    signupError: "खाता नहीं बन सका। अपनी जानकारी जाँचें और दोबारा कोशिश करें।",
    signupEmailUnavailable: "इस पते पर पुष्टि ईमेल नहीं भेज सके। ShilpSetu की टीम से संपर्क करें।",
    googleError: "Google से साइन इन शुरू नहीं हुआ। फिर कोशिश करें या दूसरा तरीका चुनें।",
    googleReturnError: "Google साइन इन पूरा नहीं हुआ। फिर कोशिश करें या ईमेल से साइन इन करें।",
    networkError: "कनेक्शन नहीं हो सका। इंटरनेट जाँचें और फिर कोशिश करें।",
    authUnavailable: "खाते में साइन इन करने के लिए Supabase कॉन्फ़िगरेशन ज़रूरी है।",
    previewHeading: "शिल्पसेतु आज़माएँ",
    previewBody: "इसी टैब में उदाहरणों के साथ लिस्टिंग, स्टॉक और खरीदार के जवाब आज़माएँ।",
    waiting: "कृपया रुकें…",
    browse: "बाज़ार देखें",
    guest: "अतिथि के रूप में जारी रखें",
    guestError: "अतिथि मोड केवल इस डिवाइस पर उपलब्ध है।",
  },
};

function AudioGuide({
  source,
  playLabel,
  stopLabel,
  onUnavailable,
}: {
  source: string;
  playLabel: string;
  stopLabel: string;
  onUnavailable: () => void;
}) {
  const hydrated = useHydrated();
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  const toggle = () => {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) {
      player.pause();
      player.currentTime = 0;
      return;
    }
    void player.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) onUnavailable();
    });
  };

  const label = playing ? stopLabel : playLabel;
  return (
    <>
      <audio
        ref={audio}
        src={source}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        className="press shilp-auth__guide"
        disabled={!hydrated}
        onClick={toggle}
        aria-label={label}
        title={label}
      >
        {playing ? (
          <Square size={15} aria-hidden="true" />
        ) : (
          <Volume2 size={17} aria-hidden="true" />
        )}
      </button>
    </>
  );
}

function AuthScreen() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const { language, set, guestPreview } = useShilp();
  const locale = language === "hi" ? "hi" : "en";
  const t = copy[locale];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const submitting = useRef(false);
  const destination = next ?? "/home";
  const authAvailable = isSupabaseConfigured();

  useEffect(() => {
    if (!authAvailable) return;
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    const googleReturn = googleReturnPath();
    const hasError = url.searchParams.has("error") || fragment.has("error");
    const returnedFromGoogle = Boolean(googleReturn && (url.searchParams.has("code") || hasError));
    let active = true;
    void supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        if (!data.user) {
          if (returnedFromGoogle) setError(t.googleReturnError);
          return;
        }
        try {
          sessionStorage.removeItem(googleReturnKey);
        } catch {
          // There is no saved destination to clear when storage is blocked.
        }
        void navigate({ href: next ?? googleReturn ?? "/home", replace: true });
      })
      .catch(() => {
        if (active && returnedFromGoogle) setError(t.googleReturnError);
      });
    return () => {
      active = false;
    };
  }, [authAvailable, navigate, next, t.googleReturnError]);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordValid =
    (creating ? [...password].length >= 8 : password.length > 0) &&
    new TextEncoder().encode(password).length <= 72;

  function redirectTo() {
    const url = new URL("/auth", window.location.origin);
    if (next) url.searchParams.set("next", next);
    return url.href;
  }

  async function run(action: () => Promise<void>) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch {
      setError(t.networkError);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authAvailable || !emailValid || !passwordValid) return;
    void run(async () => {
      if (guestPreview) await endGuestPreview();
      const credentials = { email: email.trim().toLowerCase(), password };
      const { data, error } = creating
        ? await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: redirectTo() } })
        : await supabase.auth.signInWithPassword(credentials);
      if (error) {
        const message =
          error.code === "email_not_confirmed"
            ? t.emailUnconfirmed
            : error.status === 429
              ? t.emailRateLimited
              : error.code === "email_address_not_authorized"
                ? t.signupEmailUnavailable
                : creating
                  ? t.signupError
                  : t.emailError;
        setError(message);
        return;
      }
      if (creating && !data.session) {
        setPassword("");
        setSent(true);
        return;
      }
      if (guestPreview) window.location.replace(destination);
      else await navigate({ href: destination, replace: true });
    });
  }

  function signInWithGoogle() {
    if (!authAvailable) return;
    void run(async () => {
      if (guestPreview) await endGuestPreview();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("/auth", window.location.origin).href,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data.url) {
        setError(t.googleError);
        return;
      }
      try {
        sessionStorage.setItem(
          googleReturnKey,
          JSON.stringify({
            path: next ?? googleReturnPath() ?? "/home",
            expires: Date.now() + googleReturnLifetime,
          }),
        );
      } catch {
        // The callback can still fall back to role selection.
      }
      window.location.assign(data.url);
    });
  }

  function continueAsGuest() {
    void run(async () => {
      if (!(await startGuestPreview())) {
        setError(t.guestError);
        return;
      }
      window.location.replace(destination);
    });
  }

  function toggleMode() {
    setCreating((previous) => !previous);
    setShowPassword(false);
    setNotice("");
    setError("");
  }

  const passwordAction =
    locale === "hi"
      ? showPassword
        ? "पासवर्ड छिपाएँ"
        : "पासवर्ड दिखाएँ"
      : showPassword
        ? "Hide password"
        : "Show password";

  return (
    <main className="shilp-auth" lang={locale}>
      <header className="shilp-auth__header">
        <Link className="shilp-auth__brand" to="/">
          <img src="/favicon.png" alt="" width="34" height="34" />
          <span>ShilpSetu</span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="press shilp-auth__language"
            onClick={() => {
              setError("");
              setNotice("");
              set({ language: locale === "hi" ? "en" : "hi" });
            }}
            lang={locale === "hi" ? "en" : "hi"}
          >
            {locale === "hi" ? "English" : "हिन्दी"}
          </button>
          <AppearanceControl compact />
        </div>
      </header>

      <div className="shilp-auth__layout">
        <div className="craft-photo shilp-auth__art" aria-hidden="true" />
        <div className="shilp-auth__body">
          <h1>
            {!authAvailable && guestPreviewEnabled
              ? t.previewHeading
              : sent
                ? t.checkEmail
                : creating
                  ? t.signUp
                  : t.title}
          </h1>
          {!authAvailable ? (
            <>
              <p className="shilp-auth__intro">
                {guestPreviewEnabled ? t.previewBody : t.authUnavailable}
              </p>
              {guestPreviewEnabled ? (
                <button
                  type="button"
                  className="press matte-press-primary shilp-auth__main"
                  disabled={!hydrated || busy}
                  aria-busy={busy}
                  onClick={continueAsGuest}
                >
                  <UserRound size={18} aria-hidden="true" /> {busy ? t.waiting : t.guest}
                </button>
              ) : null}
              {guestPreviewEnabled ? <p className="shilp-auth__hint">{t.authUnavailable}</p> : null}
              {error ? (
                <p className="shilp-auth__feedback" role="alert">
                  {error}
                </p>
              ) : null}
            </>
          ) : sent ? (
            <>
              <p className="shilp-auth__intro">{t.checkEmailHelp}</p>
              <button
                type="button"
                className="press matte-press-primary shilp-auth__main"
                onClick={() => {
                  setSent(false);
                  setCreating(false);
                }}
              >
                {t.back} <ArrowRight size={19} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <form onSubmit={submit}>
                <div className="shilp-auth__fields">
                  <label className="sr-only" htmlFor="auth-email">
                    {t.email}
                  </label>
                  <div className="shilp-auth__input">
                    <input
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      placeholder={t.email}
                      disabled={!hydrated}
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError("");
                      }}
                    />
                    <AudioGuide
                      key={locale}
                      source={`/login-guide/${locale}-email.mp3`}
                      playLabel={t.guide}
                      stopLabel={t.stop}
                      onUnavailable={() => setNotice(t.audioUnavailable)}
                    />
                  </div>

                  <label className="sr-only" htmlFor="auth-password">
                    {t.password}
                  </label>
                  <div className="shilp-auth__input">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder={t.password}
                      maxLength={72}
                      autoComplete={creating ? "new-password" : "current-password"}
                      disabled={!hydrated}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError("");
                      }}
                      aria-describedby={creating ? "auth-password-hint" : undefined}
                    />
                    <button
                      type="button"
                      className="press shilp-auth__guide"
                      onClick={() => setShowPassword((previous) => !previous)}
                      title={passwordAction}
                      aria-label={passwordAction}
                    >
                      {showPassword ? (
                        <EyeOff size={17} aria-hidden="true" />
                      ) : (
                        <Eye size={17} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                {creating ? (
                  <p id="auth-password-hint" className="shilp-auth__hint">
                    {t.passwordHelp}
                  </p>
                ) : null}
                {error ? (
                  <p className="shilp-auth__feedback" role="alert">
                    {error}
                  </p>
                ) : null}
                {notice ? (
                  <p className="shilp-auth__hint" role="status">
                    {notice}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="press matte-press-primary shilp-auth__main"
                  disabled={!hydrated || !authAvailable || busy || !emailValid || !passwordValid}
                  aria-busy={busy}
                >
                  {busy ? t.waiting : creating ? t.signUp : t.signIn}{" "}
                  <ArrowRight size={20} aria-hidden="true" />
                </button>
              </form>

              <div className="shilp-auth__alternatives">
                <button
                  type="button"
                  className="press shilp-auth__option"
                  disabled={!hydrated || busy}
                  onClick={toggleMode}
                >
                  {creating ? t.signIn : t.signUp}
                </button>
                <button
                  type="button"
                  className="press shilp-auth__option shilp-auth__google"
                  disabled={!hydrated || !authAvailable || busy}
                  onClick={signInWithGoogle}
                >
                  {googleIcon} {t.google}
                </button>
              </div>
              {guestPreviewEnabled ? (
                <button
                  type="button"
                  className="press shilp-auth__option mt-2.5"
                  disabled={!hydrated || busy}
                  onClick={continueAsGuest}
                >
                  <UserRound size={17} strokeWidth={1.8} aria-hidden="true" /> {t.guest}
                </button>
              ) : null}
            </>
          )}
          <Link className="shilp-auth__market" to="/market">
            {t.browse}
          </Link>
        </div>
      </div>
    </main>
  );
}

import { ArrowUpRight, FileWarning, LockKeyhole, RefreshCw, Timer, Unplug } from "lucide-react";
import vase from "@/assets/vase-after.jpg";
import { errorMessage, type ErrorLocale } from "@/lib/http-errors";
import css from "./error-screen.css?inline";

const actions = {
  market: { href: "/market", en: "Explore the marketplace", hi: "बाज़ार देखें" },
  home: { href: "/", en: "Back to ShipSeetu Exchange", hi: "शिल्पसेतु पर लौटें" },
  signin: { href: "/auth", en: "Sign in", hi: "साइन इन करें" },
  retry: { href: "", en: "Try again", hi: "फिर कोशिश करें" },
};

export function ErrorScreen({
  status,
  locale = "en",
  onRetry,
}: {
  status: number;
  locale?: ErrorLocale;
  onRetry?: () => void;
}) {
  const message = errorMessage(status, locale);
  const action = actions[message.action];
  const secondary = message.action === "home" ? actions.market : actions.home;
  const family = status === 401 || status === 403 ? "access"
    : status === 408 || status === 429 || status === 504 ? "wait"
    : status >= 500 ? "service" : "page";
  const StatusIcon = { access: LockKeyhole, wait: Timer, service: Unplug, page: FileWarning }[family];

  return (
    <main className="shilp-error" lang={locale} data-family={family}>
      <style>{css}</style>
      <header className="shilp-error__header">
        <a className="shilp-error__brand" href="/">
          <img src="/favicon.png" alt="" width="34" height="34" />
          <span>ShipSeetu Exchange</span>
        </a>
      </header>
      <div className="shilp-error__content">
        <div className="shilp-error__copy">
          <span className="shilp-error__code">{locale === "hi" ? "त्रुटि" : "Error"} {status}</span>
          <h1>{message.title}</h1>
          <p>{message.detail}</p>
          <div className="shilp-error__actions">
            {message.action === "retry" && onRetry ? (
              <button type="button" className="shilp-error__primary" onClick={onRetry}>
                {action[locale]} <RefreshCw size={17} aria-hidden="true" />
              </button>
            ) : (
              <a className="shilp-error__primary" href={action.href}>
                {action[locale]}
                {message.action === "retry" ? (
                  <RefreshCw size={17} aria-hidden="true" />
                ) : (
                  <ArrowUpRight size={17} aria-hidden="true" />
                )}
              </a>
            )}
            <a className="shilp-error__secondary" href={secondary.href}>{secondary[locale]}</a>
          </div>
        </div>
        {status === 404 ? (
          <div className="shilp-error__photo" aria-hidden="true">
            <img src={vase} alt="" />
          </div>
        ) : (
          <div className="shilp-error__symbol" aria-hidden="true">
            <StatusIcon strokeWidth={1.25} size={52} />
          </div>
        )}
      </div>
    </main>
  );
}

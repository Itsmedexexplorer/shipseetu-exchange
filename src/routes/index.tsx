import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import markImg from "@/assets/shilpsetu-mark.png";
import { useT } from "@/lib/i18n";
import { guestPreviewEnabled } from "@/lib/guest-preview.functions";
import { useShilp } from "@/lib/shilp-store";
import { SITE_URL } from "@/lib/share";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ShilpSetu — Sell Your Craft Online" },
      {
        name: "description",
        content: "ShilpSetu helps Indian artisans list their crafts and reach buyers in minutes.",
      },
      { property: "og:title", content: "ShilpSetu" },
      {
        property: "og:description",
        content: "Sell your craft online. Simple, fast, in your language.",
      },
      { property: "og:type", content: "website" },
      ...(SITE_URL ? [{ property: "og:url", content: `${SITE_URL}/` }] : []),
      { name: "twitter:card", content: "summary" },
    ],
    links: SITE_URL ? [{ rel: "canonical", href: `${SITE_URL}/` }] : [],
  }),
  component: Splash,
});

function Splash() {
  const { ready, language, role, signedIn } = useShilp();
  const t = useT();
  const returning = ready && !!language;

  const hindi = language === "hi";
  const destination = returning
    ? signedIn && role === "artisan"
      ? "/home"
      : "/market"
    : "/onboarding";

  return (
    <main className="shilp-splash relative grid min-h-dvh grid-rows-[1fr_auto] bg-splash text-splash-ink">
      {!signedIn ? (
        <Link
          to="/auth"
          className="press absolute top-[max(1rem,env(safe-area-inset-top))] right-5 flex min-h-11 items-center rounded-full border border-current/40 px-4 font-semibold sm:right-8"
        >
          {t("market.signIn")}
        </Link>
      ) : null}
      <div className="grid place-content-center place-items-center px-6 pt-9 text-center">
        <img
          src={markImg}
          alt=""
          width={88}
          height={88}
          fetchPriority="high"
          className="h-22 w-22 object-contain"
        />
        <h1 className="mt-5 font-brand text-[clamp(3.35rem,10vw,6rem)] leading-[.96]">ShilpSetu</h1>
        <p className="mt-3 text-lg text-splash-ink/75">
          {hindi ? "आपका शिल्प, ऑनलाइन।" : "Your craft, online."}
        </p>
      </div>

      <div className="mx-auto w-full max-w-94 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] desktop:pb-16">
        <Link
          to={destination}
          className="press flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-splash-ink px-5 text-lg font-bold text-splash desktop:hidden"
        >
          {returning ? t("splash.continue") : hindi ? "शुरू करें" : "Get started"}
          <ArrowRight size={19} aria-hidden="true" />
        </Link>
        <Link
          to="/market"
          className="press hidden min-h-14 w-full items-center justify-center gap-2 rounded-full bg-splash-ink px-5 text-lg font-bold text-splash desktop:flex"
        >
          {hindi ? "बाज़ार देखें" : "Browse marketplace"}{" "}
          <ArrowRight size={19} aria-hidden="true" />
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 text-sm text-splash-ink/85">
          <Link to="/language" className="flex min-h-11 items-center underline underline-offset-4">
            {hindi ? "भाषा" : "Language"}
          </Link>
          <Link
            to="/market"
            className="flex min-h-11 items-center underline underline-offset-4 desktop:hidden"
          >
            {hindi ? "बाज़ार" : "Marketplace"}
          </Link>
          <Link
            to={destination}
            className="press hidden min-h-11 items-center underline underline-offset-4 desktop:flex"
          >
            {returning ? t("splash.continue") : hindi ? "शुरू करें" : "Get started"}
          </Link>
          {guestPreviewEnabled && !signedIn ? (
            <Link
              to="/auth"
              search={{ next: "/home" }}
              className="press flex min-h-11 items-center underline underline-offset-4"
            >
              {t("guest.tryStudio")}
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  );
}

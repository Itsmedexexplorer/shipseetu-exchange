import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, AudioLines, Camera, ClipboardCheck } from "lucide-react";
import makerPhoto from "@/assets/artisan-hero.jpg";
import { JourneyHeader } from "@/components/shilp/JourneyScreen";
import { guestPreviewEnabled } from "@/lib/guest-preview.functions";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/onboarding")({
  head: () => ({ meta: [{ title: "Get started · ShilpSetu" }] }),
  component: Onboarding,
});

const steps = [
  { Icon: AudioLines, key: "journey.speak" },
  { Icon: Camera, key: "journey.photo" },
  { Icon: ClipboardCheck, key: "journey.review" },
] as const;

function Onboarding() {
  const t = useT();
  const { signedIn } = useShilp();
  return (
    <main className="bg-ivory text-forest">
      <JourneyHeader back="/" showSignIn className="max-w-6xl sm:px-8" />
      <section className="mx-auto grid w-full max-w-6xl gap-5 px-5 pt-7 pb-10 sm:px-8 md:gap-x-10 md:gap-y-6 md:pt-12 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-x-12 lg:pt-16">
        <div className="min-w-0 lg:self-end">
          <h1 className="font-brand max-w-[12ch] text-[clamp(2.75rem,6vw,5rem)] leading-[0.98] text-balance">
            {t("journey.introTitle")}
          </h1>
          <p className="mt-3 max-w-[33ch] text-base text-forest/80 sm:text-lg">
            {t("journey.introSummary")}
          </p>
        </div>
        <img
          src={makerPhoto}
          alt={t("journey.makerPhoto")}
          fetchPriority="high"
          className="aspect-[7/4] w-full rounded-[1.4rem] bg-patina object-cover object-bottom lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-[6/5]"
        />
        <div className="min-w-0 space-y-4 lg:self-start">
          <ol className="grid grid-cols-3 gap-2 border-y border-forest/18 py-3 text-sm">
            {steps.map(({ Icon, key }) => (
              <li key={key} className="flex min-w-0 items-start gap-1.5 font-semibold">
                <Icon size={18} strokeWidth={1.7} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="wrap-anywhere">{t(key)}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              to="/language"
              search={{ from: "onboarding" }}
              className="press inline-flex min-h-12 items-center gap-2 rounded-full bg-forest px-4 font-bold text-ivory"
            >
              {t("market.sell")} <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link
              to="/market"
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              {t("journey.browse")}
            </Link>
          </div>
          {guestPreviewEnabled && !signedIn ? (
            <Link
              to="/auth"
              search={{ next: "/home" }}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"
            >
              {t("guest.tryStudio")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}

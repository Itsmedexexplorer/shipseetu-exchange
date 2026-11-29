import { createFileRoute, Link } from "@tanstack/react-router";
import { AudioLines, Camera, ClipboardCheck } from "lucide-react";
import makerPhoto from "@/assets/artisan-hero.jpg";
import { JourneyScreen } from "@/components/shilp/JourneyScreen";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/onboarding")({
  head: () => ({ meta: [{ title: "Get started · ShipSeetu Exchange" }] }),
  component: Onboarding,
});

const steps = [
  { Icon: AudioLines, key: "journey.speak" },
  { Icon: Camera, key: "journey.photo" },
  { Icon: ClipboardCheck, key: "journey.review" },
] as const;

function Onboarding() {
  const t = useT();
  return (
    <JourneyScreen
      back="/"
      showSignIn
      title={t("journey.introTitle")}
      description={t("journey.introSummary")}
      footer={
        <>
          <Link
            to="/language"
            className="press flex min-h-14 items-center justify-center rounded-full bg-forest px-5 font-bold text-ivory"
          >
            {t("lang.title")}
          </Link>
          <Link
            to="/market"
            className="mx-auto flex min-h-11 w-fit items-center justify-center px-3 text-sm font-semibold underline underline-offset-4"
          >
            {t("journey.browse")}
          </Link>
        </>
      }
    >
      <img
        src={makerPhoto}
        alt=""
        fetchPriority="high"
        className="aspect-[7/4] w-full rounded-[1.35rem] bg-patina object-cover object-bottom"
      />
      <ol className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-patina p-3 text-center">
        {steps.map(({ Icon, key }) => (
          <li
            key={key}
            className="flex min-w-0 flex-col items-center gap-1.5 px-1 text-sm font-semibold"
          >
            <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
            {t(key)}
          </li>
        ))}
      </ol>
    </JourneyScreen>
  );
}

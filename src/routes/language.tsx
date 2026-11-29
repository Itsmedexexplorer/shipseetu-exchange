import { createFileRoute, useHydrated, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ChoiceRow, JourneyScreen } from "@/components/shilp/JourneyScreen";
import { Btn } from "@/components/shilp/ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { useT } from "@/lib/i18n";
import { LANGUAGES, useShilp, type LangCode } from "@/lib/shilp-store";

export const Route = createFileRoute("/language")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { from?: "market" | "profile" | "onboarding" } => {
    const from = search["from"];
    return from === "market" || from === "profile" || from === "onboarding" ? { from } : {};
  },
  head: () => ({ meta: [{ title: "Choose your language · ShilpSetu" }] }),
  component: LanguageScreen,
});

function LanguageScreen() {
  const { from } = Route.useSearch();
  const { language, signedIn, role, ready, set } = useShilp();
  const hydrated = useHydrated();
  const t = useT();
  const navigate = useNavigate();

  return (
    <JourneyScreen
      back={from === "market" ? "/market" : from === "profile" ? "/profile" : "/onboarding"}
      showSignIn
      title={t("lang.title")}
      footer={
        <Btn
          variant="forest"
          disabled={!hydrated || !ready || !language}
          onClick={() => {
            if (from === "onboarding") {
              void navigate(
                signedIn
                  ? { to: role === "artisan" ? "/setup" : "/accounts" }
                  : { to: "/auth", search: { next: "/setup" } },
              );
              return;
            }
            void navigate({
              to:
                from === "profile"
                  ? "/profile"
                  : from === "market"
                    ? "/market"
                    : signedIn
                      ? "/home"
                      : "/auth",
            });
          }}
        >
          {t("common.continue")} <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      }
    >
      <RadioGroup
        aria-label={t("lang.title")}
        disabled={!hydrated || !ready}
        value={language ?? ""}
        onValueChange={(value) => set({ language: value as LangCode })}
      >
        {LANGUAGES.map(({ code, native, label }) => (
          <ChoiceRow key={code} value={code}>
            <span lang={code} className="font-semibold">
              {native}
            </span>
            {native !== label ? <span className="text-sm text-forest/75">{label}</span> : null}
          </ChoiceRow>
        ))}
      </RadioGroup>
    </JourneyScreen>
  );
}

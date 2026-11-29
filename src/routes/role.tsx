import { createFileRoute, useHydrated, useNavigate } from "@tanstack/react-router";
import { ArrowRight, AudioLines, Handshake, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { ChoiceRow, JourneyScreen } from "@/components/shilp/JourneyScreen";
import { Btn } from "@/components/shilp/ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { useT } from "@/lib/i18n";
import { emptyProfile, useShilp, type Role } from "@/lib/shilp-store";

export const Route = createFileRoute("/role")({
  validateSearch: (search: Record<string, unknown>) =>
    search["add"] === true ? { add: true } : {},
  head: () => ({ meta: [{ title: "Choose how to use ShipSeetu Exchange" }] }),
  component: RoleScreen,
});

const roles = [
  { id: "artisan", Icon: AudioLines },
  { id: "buyer", Icon: ShoppingBag },
  { id: "org", Icon: Handshake },
] as const;

function RoleScreen() {
  const { add } = Route.useSearch();
  const { role, signedIn, accountId, set } = useShilp();
  const hydrated = useHydrated();
  const [choice, setChoice] = useState<Role | null>(null);
  const selected = choice ?? (add ? null : role);
  const t = useT();
  const navigate = useNavigate();

  const proceed = () => {
    if (!selected) return;
    if (selected === "artisan" || add) {
      if (signedIn && selected === "artisan" && role === selected && accountId && !add) {
        void navigate({ to: "/home" });
      } else {
        void navigate({ to: "/setup", search: { as: selected, ...(add ? { add: true } : {}) } });
      }
      return;
    }
    if (role !== selected) {
      set({ role: selected, accountId: null, profile: emptyProfile });
    }
    void navigate({ to: "/market" });
  };

  return (
    <JourneyScreen
      back={add ? "/accounts" : "/language"}
      showSignIn
      title={t("journey.roleTitle")}
      footer={
        <Btn variant="forest" disabled={!hydrated || !selected} onClick={proceed}>
          {selected === "artisan" || !selected || add ? t("common.continue") : t("journey.browse")}
          <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      }
    >
      <RadioGroup
        aria-label={t("journey.roleTitle")}
        disabled={!hydrated}
        value={selected ?? ""}
        onValueChange={(value) => setChoice(value as Role)}
      >
        {roles.map(({ id, Icon }) => (
          <ChoiceRow key={id} value={id}>
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-patina"
            >
              <Icon size={20} strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block font-bold">{t(`role.${id}`)}</span>
              <span className="block text-sm text-forest/75">{t(`journey.role.${id}`)}</span>
            </span>
          </ChoiceRow>
        ))}
      </RadioGroup>
    </JourneyScreen>
  );
}

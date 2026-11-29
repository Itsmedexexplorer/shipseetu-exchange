import { createFileRoute, useHydrated, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AvatarPicker } from "@/components/shilp/AvatarPicker";
import { JourneyScreen } from "@/components/shilp/JourneyScreen";
import { Btn, Field } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { emptyProfile, useShilp, type Profile, type Role } from "@/lib/shilp-store";
import { isAge, LIMITS } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/setup")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { as?: Role; add?: true; from?: "market" | "profile" } => {
    const role = search["as"];
    const as = role === "artisan" || role === "buyer" || role === "org" ? role : undefined;
    const from = search["from"];
    return {
      ...(as ? { as } : {}),
      ...(search["add"] === true ? { add: true } : {}),
      ...(from === "market" || from === "profile" ? { from } : {}),
    };
  },
  head: () => ({ meta: [{ title: "Your profile · ShipSeetu Exchange" }] }),
  component: SetupScreen,
});

function SetupScreen() {
  const { as, add, from } = Route.useSearch();
  const { profile, setProfile, role, accountId, createAccount, ready } = useShilp();
  const hydrated = useHydrated();
  const [changes, setChanges] = useState<Partial<Profile>>({});
  const t = useT();
  const navigate = useNavigate();
  const selected = as ?? role ?? "artisan";
  const creating = add || !accountId || role !== selected;
  const details = {
    ...(creating && (add || role !== selected) ? emptyProfile : profile),
    ...changes,
  };
  const update = (patch: Partial<Profile>) => setChanges((previous) => ({ ...previous, ...patch }));
  const ageOk = isAge(details.age);
  const formReady = ready && hydrated;
  const valid = details.name.trim().length > 1 && ageOk;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formReady || !valid) return;
    const next = { ...details, name: details.name.trim() };
    if (creating) createAccount(selected, next);
    else setProfile(next);
    void navigate({
      to: from === "profile" ? "/profile" : selected === "artisan" ? "/home" : "/market",
      replace: true,
    });
  };

  return (
    <JourneyScreen
      back={from === "market" ? "/market" : from === "profile" ? "/profile" : "/role"}
      title={t("journey.profileTitle")}
      footer={
        <Btn type="submit" form="new-profile" disabled={!formReady || !valid} variant="forest">
          {from === "profile"
            ? t("journey.saveProfile")
            : selected === "artisan"
              ? t("journey.openStudio")
              : t("journey.browse")}
          <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      }
    >
      <form id="new-profile" onSubmit={submit}>
        <fieldset disabled={!formReady} className="space-y-4">
          <Field
            label={t("setup.name")}
            placeholder={t("setup.namePh")}
            maxLength={LIMITS.name}
            autoComplete="name"
            required
            value={details.name}
            onChange={(event) => update({ name: event.target.value })}
          />
          <Field
            label={t("setup.location")}
            placeholder={t("setup.locationPh")}
            maxLength={LIMITS.location}
            value={details.location}
            onChange={(event) => update({ location: event.target.value })}
          />
          {selected !== "buyer" ? (
            <Field
              label={t("setup.craft")}
              placeholder={t("setup.craftPh")}
              maxLength={LIMITS.craft}
              value={details.craft}
              onChange={(event) => update({ craft: event.target.value })}
            />
          ) : null}
          <details className="rounded-2xl border border-forest/15 bg-white/45 px-4">
            <summary className="list-item min-h-12 cursor-pointer py-3 font-semibold marker:text-forest/75">
              {t("journey.optionalDetails")}
            </summary>
            <div className="space-y-4 pt-1 pb-4">
              <Field
                label={t("setup.age")}
                placeholder={t("setup.agePh")}
                inputMode="numeric"
                maxLength={LIMITS.age}
                error={ageOk ? null : t("journey.ageError")}
                value={details.age}
                onChange={(event) => update({ age: event.target.value })}
              />
              <AvatarPicker
                size="sm"
                value={details.avatar}
                name={details.name}
                onChange={(avatar) => update({ avatar })}
                label={t("profile.changePhoto")}
                removeLabel={t("profile.removePhoto")}
              />
            </div>
          </details>
        </fieldset>
      </form>
    </JourneyScreen>
  );
}

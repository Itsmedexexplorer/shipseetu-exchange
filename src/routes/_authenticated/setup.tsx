import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  ): { from?: "market" | "profile"; add?: true } => {
    const from = search["from"];
    return {
      ...(from === "market" || from === "profile" ? { from } : {}),
      ...(search["add"] === true ? { add: true } : {}),
    };
  },
  head: () => ({ meta: [{ title: "Your profile · ShilpSetu" }] }),
  component: SetupScreen,
});

function SetupScreen() {
  const { from, add } = Route.useSearch();
  return <ProfileForm key={add ? "add" : "edit"} from={from} add={add} />;
}

function ProfileForm({
  from,
  add,
}: {
  from: "market" | "profile" | undefined;
  add: true | undefined;
}) {
  const { profile, setProfile, addProfile, ready } = useShilp();
  const hydrated = useHydrated();
  const [changes, setChanges] = useState<Partial<Profile>>({});
  const [role, setRole] = useState<Role | "">("");
  const t = useT();
  const navigate = useNavigate();
  const details = { ...(add ? emptyProfile : profile), ...changes };
  const update = (patch: Partial<Profile>) => setChanges((previous) => ({ ...previous, ...patch }));
  const ageOk = isAge(details.age);
  const formReady = ready && hydrated;
  const valid = details.name.trim().length > 1 && ageOk && (!add || Boolean(role));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formReady || !valid) return;
    const updated = { ...details, name: details.name.trim() };
    if (add) {
      if (!role) return;
      addProfile(role, updated);
      void navigate({ to: "/profile", replace: true });
      return;
    }
    setProfile(updated);
    void navigate({
      to: from === "market" ? "/market" : from === "profile" ? "/profile" : "/home",
      replace: true,
    });
  };

  return (
    <JourneyScreen
      back={add ? "/accounts" : from === "market" ? "/market" : "/profile"}
      title={t(add ? "accounts.add" : "journey.profileTitle")}
      footer={
        <Btn type="submit" form="new-profile" disabled={!formReady || !valid} variant="forest">
          {t(add || from ? "journey.saveProfile" : "journey.openStudio")}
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
          {add ? (
            <div className="block space-y-2 font-semibold">
              <span>{t("accounts.type")}</span>
              <Select
                value={role}
                required
                onValueChange={(value) => {
                  setRole(value === "artisan" || value === "buyer" || value === "org" ? value : "");
                }}
              >
                <SelectTrigger aria-label={t("accounts.type")}>
                  <SelectValue placeholder={t("accounts.chooseType")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="artisan">{t("role.artisan")}</SelectItem>
                  <SelectItem value="buyer">{t("role.buyer")}</SelectItem>
                  <SelectItem value="org">{t("role.org")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <Field
            label={t("setup.location")}
            placeholder={t("setup.locationPh")}
            maxLength={LIMITS.location}
            value={details.location}
            onChange={(event) => update({ location: event.target.value })}
          />
          <Field
            label={t("setup.craft")}
            placeholder={t("setup.craftPh")}
            maxLength={LIMITS.craft}
            value={details.craft}
            onChange={(event) => update({ craft: event.target.value })}
          />
          <details className="rounded-2xl border border-forest/15 bg-surface/45 px-4">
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

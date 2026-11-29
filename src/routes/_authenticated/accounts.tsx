import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, ChevronRight, Plus, UserRound } from "lucide-react";
import { Screen, Title, TopBar } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({ meta: [{ title: "Switch profile · ShilpSetu" }] }),
  component: AccountsScreen,
});

function AccountsScreen() {
  const { profiles, activeProfileId, selectProfile, ready } = useShilp();
  const navigate = useNavigate();
  const t = useT();

  return (
    <Screen>
      <TopBar onBack={() => void navigate({ to: "/profile" })} />
      <Title>{t("accounts.switch")}</Title>
      {ready ? (
        <ul className="space-y-2 px-5">
          {profiles.map(({ id, role, profile }) => {
            const active = id === activeProfileId;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    selectProfile(id);
                    void navigate({
                      to: active ? "/profile" : role === "artisan" ? "/home" : "/market",
                    });
                  }}
                  className={`press flex min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-left ${active ? "border-forest/30 bg-patina" : "border-forest/15 bg-ivory"}`}
                >
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-ivory text-forest">
                    {profile.avatar ? (
                      <img src={profile.avatar} alt="" className="size-full object-cover" />
                    ) : (
                      <UserRound size={20} aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-bold">
                      {profile.name || t("profile.noName")}
                    </span>
                    <span className="block text-sm text-forest/75">{t(`role.${role}`)}</span>
                  </span>
                  {active ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={18} aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="mt-auto px-5 pt-8 pb-8">
        <Link
          to="/setup"
          search={{ add: true }}
          className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-forest px-4 font-bold text-ivory"
        >
          <Plus size={19} aria-hidden="true" /> {t("accounts.add")}
        </Link>
      </div>
    </Screen>
  );
}

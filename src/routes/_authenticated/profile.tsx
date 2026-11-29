import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ChevronRight,
  CircleHelp,
  Compass,
  Languages,
  LogOut,
  MessagesSquare,
  PackageOpen,
  PencilLine,
  UsersRound,
} from "lucide-react";
import { AvatarPicker } from "@/components/shilp/AvatarPicker";
import { AppearanceControl } from "@/components/shilp/AppearanceControl";
import { BottomNav } from "@/components/shilp/BottomNav";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Your profile · ShilpSetu" }] }),
  component: ProfileScreen,
});

function ProfileScreen() {
  const { profile, setProfile, myProducts, sentInquiries, role, switchRole } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const isBuyer = role === "buyer" || role === "org";
  const rows = [
    { Icon: UsersRound, key: "accounts.switch", to: "/accounts" },
    isBuyer
      ? { Icon: Compass, key: "nav.explore", to: "/market" }
      : { Icon: PackageOpen, key: "studio.inventory", to: "/catalog" },
    { Icon: MessagesSquare, key: isBuyer ? "nav.inquiries" : "profile.orders", to: "/orders" },
    { Icon: Languages, key: "profile.language", to: "/language" },
    { Icon: CircleHelp, key: "profile.help", to: "/onboarding" },
    { Icon: LogOut, key: "profile.logout", to: "/logout" },
  ] as const;

  const subtitle = [
    profile.location,
    profile.craft || (role ? t(`role.${role}`) : ""),
    profile.age ? `${profile.age} ${t("profile.years")}` : "",
    isBuyer
      ? `${sentInquiries.length} ${t("profile.sent")}`
      : `${myProducts.length} ${t("profile.listed")}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-forest sm:px-6 desktop:pt-0 desktop:pb-8">
      <h1 className="text-[clamp(2.15rem,7vw,3.2rem)] leading-none font-bold">
        {t("profile.title")}
      </h1>

      <div className="mt-5 rounded-[1.45rem] bg-patina p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="break-words text-xl font-bold">{profile.name || t("profile.noName")}</p>
            <p className="mt-0.5 text-sm text-forest/78">{subtitle}</p>
          </div>
          <Link
            to="/setup"
            search={{ from: "profile" }}
            aria-label={t("profile.edit")}
            title={t("profile.edit")}
            className="press grid size-11 shrink-0 place-items-center rounded-full border border-forest/25 bg-ivory"
          >
            <PencilLine size={18} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-4">
          <AvatarPicker
            value={profile.avatar}
            name={profile.name}
            onChange={(avatar) => setProfile({ avatar })}
            label={t("profile.changePhoto")}
            removeLabel={t("profile.removePhoto")}
            size="sm"
          />
        </div>
      </div>

      <fieldset className="mt-5">
        <legend className="mb-2 font-semibold">{t("accounts.roleTitle")}</legend>
        <div className="grid grid-cols-3 gap-1 rounded-[1.15rem] border border-forest/15 bg-surface/65 p-1">
          {(["artisan", "buyer", "org"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={role === item}
              onClick={() => {
                switchRole(item);
                void navigate({ to: item === "artisan" ? "/home" : "/market" });
              }}
              className={`press min-h-11 rounded-xl px-1.5 text-sm font-semibold ${role === item ? "bg-forest text-ivory" : "text-forest"}`}
            >
              {t(`role.${item}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <AppearanceControl className="mt-5" />

      <nav
        aria-label={t("profile.title")}
        className="mt-5 divide-y divide-forest/13 border-y border-forest/13"
      >
        {rows.map(({ to, key, Icon }) => (
          <Link
            key={key}
            to={to}
            search={to === "/language" ? { from: "profile" } : {}}
            className={`press flex min-h-13 items-center gap-3 px-2 py-2.5 font-semibold ${to === "/logout" ? "text-terracotta-deep" : ""}`}
          >
            <Icon size={19} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            <span className="min-w-0 flex-1">{t(key)}</span>
            <ChevronRight size={17} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      <BottomNav />
    </main>
  );
}

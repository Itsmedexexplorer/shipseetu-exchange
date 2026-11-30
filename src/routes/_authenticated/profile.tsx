import { createFileRoute, Link } from "@tanstack/react-router";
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
import { ArtisanStory } from "@/components/shilp/ArtisanStory";
import { BottomNav } from "@/components/shilp/BottomNav";
import { WorkspaceHeading } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Your profile · ShilpSetu" }] }),
  component: ProfileScreen,
});

function ProfileScreen() {
  const { profile, setProfile, myProducts, sentInquiries, role } = useShilp();
  const t = useT();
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
    t(`role.${role}`),
    profile.location,
    profile.craft,
    profile.age ? `${profile.age} ${t("profile.years")}` : "",
    isBuyer
      ? `${sentInquiries.length} ${t("profile.sent")}`
      : `${myProducts.length} ${t("profile.listed")}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="workspace-content" id="workspace-content" tabIndex={-1}>
      <WorkspaceHeading title={t("profile.title")} art="profile" />
      <div className="workspace-body workspace-profile">
        <section className="min-w-0">
          <div className="matte-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-xl font-bold">
                  {profile.name || t("profile.noName")}
                </p>
                <p className="mt-0.5 text-sm text-forest/78">{subtitle}</p>
              </div>
              <Link
                to="/setup"
                search={{ from: "profile" }}
                aria-label={t("profile.edit")}
                title={t("profile.edit")}
                className="press matte-icon"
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

          {!isBuyer ? <ArtisanStory /> : null}
        </section>

        <section className="matte-card min-w-0 rounded-2xl p-4">
          <AppearanceControl />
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
        </section>
      </div>
      <BottomNav />
    </main>
  );
}

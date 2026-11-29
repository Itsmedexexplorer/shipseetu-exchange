import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  AudioLines,
  Camera,
  CircleUserRound,
  IndianRupee,
  PackageOpen,
} from "lucide-react";
import { BottomNav } from "@/components/shilp/BottomNav";
import { Empty, StatusChip } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { rupees, useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Your studio · ShilpSetu" }] }),
  component: HomeScreen,
});

const shortcuts = [
  { to: "/catalog", label: "studio.inventory", Icon: PackageOpen },
  { to: "/price", label: "home.price", Icon: IndianRupee },
  { to: "/capture", label: "studio.quickPhoto", Icon: Camera },
  { to: "/profile", label: "studio.profileHelp", Icon: CircleUserRound },
] as const;

function HomeScreen() {
  const { artisanName, myProducts, draft, resetDraft, role, ready } = useShilp();
  const t = useT();
  const navigate = useNavigate();

  if (!ready) return null;
  if (role !== "artisan") return <Navigate to="/market" replace />;

  const published = myProducts.some(
    (product) => product.id === draft.listingId && product.status !== "draft",
  );
  const canResume =
    !published &&
    Boolean(
      draft.title.trim() || draft.description.trim() || draft.transcript.trim() || draft.photo,
    );
  const resumeDraft = () => {
    if (!canResume) resetDraft();
    const to =
      canResume && (draft.title.trim() || draft.description.trim())
        ? "/edit"
        : canResume && draft.transcript.trim() && !draft.photo
          ? "/capture"
          : "/voice";
    void navigate({ to });
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-5 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] text-forest sm:px-6 desktop:pt-0 desktop:pb-8">
      <header>
        <h1 className="text-[clamp(2.15rem,7vw,3.2rem)] leading-none font-bold">
          {t("studio.heading")}
        </h1>
        {artisanName !== "Friend" ? (
          <p className="mt-2 text-base text-forest/75">
            {t("home.greet")}, {artisanName}
          </p>
        ) : null}
      </header>

      <button
        type="button"
        onClick={resumeDraft}
        className="press flex min-h-24 w-full items-center gap-3.5 rounded-[1.5rem] bg-forest p-4 text-left text-ivory sm:p-5"
      >
        <span
          className="grid size-12 shrink-0 place-items-center rounded-full bg-ivory/13"
          aria-hidden="true"
        >
          {canResume && draft.photo ? (
            <img className="size-full rounded-full object-cover" src={draft.photo} alt="" />
          ) : (
            <AudioLines size={27} strokeWidth={1.75} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl leading-tight font-bold">
            {t(canResume ? "studio.resume" : "studio.newListing")}
          </span>
          <span className="block text-sm text-ivory/83">
            {canResume ? draft.title.trim() || t("studio.resumeHint") : t("studio.speak")}
          </span>
        </span>
        <ArrowRight size={20} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
      </button>

      <nav
        aria-label={t("studio.heading")}
        className="grid grid-cols-2 gap-2.5 desktop:grid-cols-4"
      >
        {shortcuts.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            onClick={to === "/capture" && !canResume ? resetDraft : undefined}
            className="press flex min-h-12 min-w-0 items-center gap-2 rounded-2xl border border-forest/18 bg-white/58 px-3 py-2 text-sm font-semibold"
          >
            <Icon size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />{" "}
            {t(to === "/capture" && canResume ? "voiceFlow.addPhoto" : label)}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="recent-listings">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="recent-listings" className="text-xl font-bold">
            {t("home.recent")}
          </h2>
          {myProducts.length ? (
            <Link
              to="/catalog"
              className="press inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
            >
              {t("common.seeAll")}
            </Link>
          ) : null}
        </div>
        {myProducts.length === 0 ? (
          <div className="mt-3">
            <Empty title={t("home.emptyTitle")} body={t("studio.empty")} />
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-forest/13 border-y border-forest/13">
            {myProducts.slice(0, 3).map((product) => (
              <li key={product.id}>
                <Link
                  to="/product/$id"
                  params={{ id: product.id }}
                  className="press flex items-center gap-3 py-3"
                >
                  {product.image ? (
                    <img
                      src={product.image}
                      alt=""
                      loading="lazy"
                      className="size-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-patina">
                      <PackageOpen size={21} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{product.title}</span>
                    <span className="text-sm text-terracotta-deep">{rupees(product.price)}</span>
                  </span>
                  <StatusChip status={product.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <BottomNav />
    </main>
  );
}

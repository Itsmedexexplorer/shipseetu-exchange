import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  AudioLines,
  Camera,
  CircleUserRound,
  MessageCircle,
  IndianRupee,
  PackageOpen,
} from "lucide-react";
import { BottomNav } from "@/components/shilp/BottomNav";
import { Empty, StatusChip, WorkspaceHeading } from "@/components/shilp/ui";
import { guestWorkspaceSample, sampleListingId } from "@/lib/guest-sample";
import { useT } from "@/lib/i18n";
import { emptyDraft, rupees, useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Your studio · ShilpSetu" }] }),
  component: HomeScreen,
});

const shortcuts = [
  { to: "/assistant", label: "studio.assistant", Icon: MessageCircle },
  { to: "/catalog", label: "studio.inventory", Icon: PackageOpen },
  { to: "/price", label: "home.price", Icon: IndianRupee },
  { to: "/capture", label: "studio.quickPhoto", Icon: Camera },
  { to: "/profile", label: "studio.profileHelp", Icon: CircleUserRound },
] as const;

function HomeScreen() {
  const {
    artisanName,
    myProducts,
    resetDraft,
    role,
    ready,
    guestPreview,
    loadGuestWorkspace,
    draft,
    draftSync,
    patchDraft,
    profile,
  } = useShilp();
  const t = useT();
  const navigate = useNavigate();

  if (!ready) {
    return (
      <main
        aria-label={t("studio.heading")}
        aria-busy="true"
        className="flex min-w-0 flex-1 flex-col gap-5 px-4 pt-5 sm:px-6 desktop:pt-0"
      >
        <div aria-hidden="true" className="studio-skeleton flex flex-col gap-5">
          <div className="h-10 w-44 rounded-2xl bg-forest/10" />
          <div className="h-24 rounded-[1.5rem] bg-forest/10" />
          <div className="grid grid-cols-2 gap-2.5 desktop:grid-cols-4">
            {shortcuts.map(({ to }) => (
              <div key={to} className="h-12 rounded-2xl bg-forest/10" />
            ))}
          </div>
        </div>
      </main>
    );
  }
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
  const sampleReady = myProducts.some((product) => product.id === sampleListingId);
  const hasDraft = Boolean(
    draft.title ||
    draft.description ||
    draft.transcript ||
    draft.photo ||
    draft.price ||
    draft.craft,
  );
  const reviewSample = () => {
    if (!hasDraft) {
      const { listing } = guestWorkspaceSample(profile);
      patchDraft({
        ...emptyDraft,
        title: listing.title,
        description: listing.description,
        photo: listing.image,
        material: listing.material,
        category: listing.category,
        craft: listing.craft,
        price: listing.price,
        stockCount: listing.stockCount ?? null,
      });
    }
    void navigate({ to: "/review" });
  };

  return (
    <main id="workspace-content" tabIndex={-1} className="workspace-content">
      <WorkspaceHeading
        title={t("studio.heading")}
        art="studio"
        description={artisanName !== "Friend" ? `${t("home.greet")}, ${artisanName}` : null}
      />
      <div className="workspace-body flex flex-col gap-5">
        {draftSync !== "idle" ? (
          <p
            role="status"
            className="rounded-xl border border-forest/15 bg-patina/60 px-3 py-2 text-sm"
          >
            {draftSync === "synced"
              ? "Draft backed up privately."
              : draftSync === "offline"
                ? "Offline. This draft will sync when you reconnect."
                : draftSync === "syncing"
                  ? "Backing up your draft…"
                  : draftSync === "conflict"
                    ? "A newer cloud draft exists. Your local changes are still on this device."
                    : "Cloud backup unavailable. Your draft is still on this device."}
          </p>
        ) : null}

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
              className="press flex min-h-12 min-w-0 items-center gap-2 rounded-2xl border border-forest/18 bg-surface/58 px-3 py-2 text-sm font-semibold"
            >
              <Icon size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />{" "}
              {t(to === "/capture" && canResume ? "voiceFlow.addPhoto" : label)}
            </Link>
          ))}
        </nav>

        {guestPreview ? (
          <section
            aria-labelledby="guest-workspace-title"
            className="rounded-2xl border border-forest/16 bg-patina/50 p-4 sm:p-5"
          >
            <h2 id="guest-workspace-title" className="text-lg leading-tight font-bold">
              {t("guest.sampleTitle")}
            </h2>
            <p className="mt-1 max-w-[60ch] text-sm text-forest/80">{t("guest.sampleBody")}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {sampleReady ? (
                <>
                  <p className="sr-only" role="status">
                    {t("guest.sampleReady")}
                  </p>
                  <Link
                    to="/catalog"
                    className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
                  >
                    {t("guest.sampleInventory")}
                  </Link>
                  <Link
                    to="/orders"
                    search={{ view: "received" }}
                    className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
                  >
                    {t("guest.sampleInquiry")}
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  className="press inline-flex min-h-11 items-center rounded-full bg-forest px-4 text-sm font-bold text-ivory"
                  onClick={loadGuestWorkspace}
                >
                  {t("guest.loadSample")}
                </button>
              )}
              <button
                type="button"
                className="press inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
                onClick={reviewSample}
              >
                {t(hasDraft ? "guest.reviewDraft" : "guest.reviewSample")}
              </button>
            </div>
          </section>
        ) : null}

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
      </div>
      <BottomNav />
    </main>
  );
}

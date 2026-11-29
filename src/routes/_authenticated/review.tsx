import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, PencilLine } from "lucide-react";
import { useRef, useState } from "react";
import { Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { rupees, useShilp } from "@/lib/shilp-store";
import { hasListingDetails, isListingPrice } from "@/lib/validate";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/haptics";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [{ title: "Review listing · ShilpSetu" }] }),
  component: ReviewScreen,
});

function ReviewScreen() {
  const t = useT();
  const { draft, publishDraft, guestPreview, ready } = useShilp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  const rows = [
    { label: t("publishReview.title"), value: draft.title, to: "/edit" },
    { label: t("publishReview.description"), value: draft.description, to: "/edit" },
    {
      label: t("publishReview.price"),
      value: draft.price ? rupees(draft.price) : "",
      to: "/price",
    },
    { label: t("publishReview.category"), value: draft.category, to: "/edit" },
    { label: t("publishReview.material"), value: draft.material, to: "/edit" },
    { label: t("publishReview.craft"), value: draft.craft, to: "/edit" },
    { label: t("publishReview.keywords"), value: draft.keywords.join(", "), to: "/edit" },
  ] as const;
  const needsPhotoUpload = !guestPreview && Boolean(draft.photo && !draft.photoId);
  const canPublish =
    ready &&
    hasListingDetails(draft.title, draft.description) &&
    isListingPrice(draft.price) &&
    !needsPhotoUpload;

  const publish = async () => {
    if (!canPublish || active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      const product = await publishDraft("published");
      haptic("success");
      await navigate({ to: "/published", search: { id: product.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("publishReview.error"));
    } finally {
      active.current = false;
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title={t("draft.listing")} />
      <Title>{t("publishReview.heading")}</Title>
      <div className="px-5">
        {draft.photo ? (
          <img
            src={draft.photo}
            alt={draft.title}
            className="aspect-[4/3] w-full rounded-[1.35rem] bg-sand object-contain"
          />
        ) : (
          <Link
            to="/capture"
            className="press flex min-h-14 items-center justify-center rounded-2xl border border-forest/22 font-semibold underline underline-offset-4"
          >
            {t("photoStudio.add")}
          </Link>
        )}
        <dl className="mt-5 divide-y divide-forest/13 border-y border-forest/13">
          {rows.map(({ label, value, to }) => (
            <div key={label} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1 py-1">
                <dt className="text-sm text-forest/75">{label}</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words font-semibold">
                  {value || "—"}
                </dd>
              </div>
              <Link
                to={to}
                aria-label={t("publishReview.editField").replace("{field}", label)}
                className="press grid size-11 shrink-0 place-items-center rounded-full bg-patina text-forest"
              >
                <PencilLine size={17} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </dl>
        {draft.reviewNote ? (
          <p className="mt-3 rounded-xl bg-terracotta/10 px-3 py-2 text-sm font-semibold text-terracotta-deep">
            {draft.reviewNote}
          </p>
        ) : null}
      </div>
      <div className="mt-auto space-y-2 px-5 pt-6 pb-7">
        {needsPhotoUpload ? (
          <Link
            to="/capture"
            className="press flex min-h-11 items-center justify-center font-semibold underline"
          >
            {t("publishReview.reupload")}
          </Link>
        ) : canPublish ? null : (
          <p className="text-sm text-forest/75">{t("publishReview.required")}</p>
        )}
        {error ? (
          <p role="alert" className="text-sm text-terracotta-deep">
            {error}
          </p>
        ) : null}
        <Btn
          variant="forest"
          onClick={() => void publish()}
          disabled={!canPublish || busy}
          aria-busy={busy}
        >
          {busy
            ? t("publishReview.saving")
            : guestPreview
              ? t("publishReview.savePreview")
              : t("publishReview.publish")}{" "}
          <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      </div>
    </Screen>
  );
}

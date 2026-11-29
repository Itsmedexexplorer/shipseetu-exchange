import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, PencilLine } from "lucide-react";
import { useRef, useState } from "react";
import { Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { rupees, useShilp } from "@/lib/shilp-store";
import { hasListingDetails, isListingPrice } from "@/lib/validate";
import { haptic } from "@/lib/haptics";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [{ title: "Review listing · ShilpSetu" }] }),
  component: ReviewScreen,
});

function ReviewScreen() {
  const { draft, publishDraft, guestPreview, ready } = useShilp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  const rows = [
    { label: "Title", value: draft.title, to: "/edit" },
    { label: "Description", value: draft.description, to: "/edit" },
    { label: "Price", value: draft.price ? rupees(draft.price) : "", to: "/price" },
    { label: "Category", value: draft.category, to: "/edit" },
    { label: "Material", value: draft.material, to: "/edit" },
    { label: "Craft type", value: draft.craft, to: "/edit" },
    { label: "Keywords", value: draft.keywords.join(", "), to: "/edit" },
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
      setError(
        err instanceof Error
          ? err.message
          : "Couldn’t publish. Your draft is saved here. Try again.",
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Listing" />
      <Title>Review your listing</Title>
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
            Add a photo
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
                aria-label={`Edit ${label.toLowerCase()}`}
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
            Re-upload this draft’s photo to publish
          </Link>
        ) : canPublish ? null : (
          <p className="text-sm text-forest/75">
            Add a title, description, and a valid price to publish.
          </p>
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
          {busy ? "Saving…" : guestPreview ? "Save preview" : "Publish listing"}{" "}
          <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      </div>
    </Screen>
  );
}

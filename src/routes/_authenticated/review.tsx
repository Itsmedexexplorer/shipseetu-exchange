import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, PencilLine } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/haptics";
import { Btn, Field, Screen, Title, TopBar } from "@/components/shilp/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ReadAloud,
  VoiceCapture,
  VoiceConfirmation,
  voiceButtonClass,
  voiceDialogClass,
  voiceSummary,
} from "@/components/shilp/VoiceAssist";
import { rupees, useShilp, type Draft } from "@/lib/shilp-store";
import { hasListingDetails, isListingPrice, LIMITS } from "@/lib/validate";
import { confirmedVoiceFields, wholeNumber } from "@/lib/voice-assistance";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [{ title: "Review listing · ShilpSetu" }] }),
  component: ReviewScreen,
});

function ReviewScreen() {
  const t = useT();
  const { draft, patchDraft, publishDraft, guestPreview, language, ready } = useShilp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const active = useRef(false);
  const hindi = language === "hi";
  const stock = draft.stockCount ?? null;
  const stockLabel =
    stock === 0
      ? hindi
        ? "स्टॉक ख़त्म"
        : "Out of stock"
      : stock === null
        ? hindi
          ? "मात्रा दर्ज नहीं है"
          : "Quantity unspecified"
        : String(stock);
  const speech = voiceSummary(language, { title: draft.title, price: draft.price, stock });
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
        <div className="mt-4 flex flex-wrap gap-2">
          <ReadAloud text={speech} label={hindi ? "लिस्टिंग सुनें" : "Read listing aloud"} />
          <ListingCorrections draft={draft} onApply={patchDraft} hindi={hindi} />
        </div>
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
          <div className="py-3">
            <dt className="text-sm text-forest/75">
              {hindi ? "स्टॉक में मात्रा" : "Stock quantity"}
            </dt>
            <dd className="font-semibold">{stockLabel}</dd>
          </div>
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
        <Btn
          variant="forest"
          onClick={() => {
            setError("");
            setConfirming(true);
          }}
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
      <VoiceConfirmation
        open={confirming}
        onClose={() => setConfirming(false)}
        title={hindi ? "लिस्टिंग की पुष्टि करें" : "Confirm listing"}
        description={
          hindi
            ? "सहेजने से पहले नाम, क़ीमत और स्टॉक जाँचें।"
            : "Check the title, per-piece price, and stock before saving."
        }
        speech={speech}
        action={guestPreview ? "Save preview" : "Publish listing"}
        onConfirm={() => void publish()}
        busy={busy}
        error={error}
      >
        <p className="rounded-xl bg-patina p-3 font-semibold wrap-anywhere">
          {draft.title}
          <br />
          {rupees(draft.price)} {hindi ? "प्रति पीस" : "per piece"}
          <br />
          {stockLabel}
        </p>
      </VoiceConfirmation>
    </Screen>
  );
}

function ListingCorrections({
  draft,
  onApply,
  hindi,
}: {
  draft: Draft;
  onApply: (patch: Partial<Draft>) => void;
  hindi: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState({ title: "", price: "", stock: "" });
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const priceValid = (wholeNumber(fields.price, LIMITS.price) ?? 0) > 0 || !fields.price;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setFields({
            title: draft.title,
            price: draft.price,
            stock: draft.stockCount?.toString() ?? "",
          });
          setPending(false);
          setNotice("");
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className={voiceButtonClass}>
          <PencilLine size={17} aria-hidden="true" />{" "}
          {hindi ? "लिस्टिंग सुधारें" : "Correct listing"}
        </button>
      </DialogTrigger>
      <DialogContent className={voiceDialogClass}>
        <DialogTitle>{hindi ? "लिस्टिंग सुधारें" : "Correct listing"}</DialogTitle>
        <DialogDescription className="text-forest/80">
          {hindi
            ? "बोलें, “क़ीमत 850 रुपये प्रति पीस और स्टॉक 12 करें।” नीचे बदलाव जाँचें।"
            : "Say “Change the price to 850 rupees per piece and set stock to 12,” then check the fields below."}
        </DialogDescription>
        <VoiceCapture
          label={hindi ? "सुधार बोलें" : "Speak corrections"}
          mode="listing"
          onPending={setPending}
          onRecording={(recording) => {
            const { title, price, stock } = confirmedVoiceFields(recording);
            setNotice(
              !title && !price && stock === null
                ? hindi
                  ? "कोई साफ़ बदलाव नहीं मिला। नीचे लिखें या फिर बोलें।"
                  : "No clear correction found. Edit the fields below or record again."
                : "",
            );
            setFields((previous) => ({
              title: title || previous.title,
              price: price || previous.price,
              stock: stock?.toString() ?? previous.stock,
            }));
          }}
        />
        {notice ? (
          <p role="status" className="text-sm">
            {notice}
          </p>
        ) : null}
        <Field
          label={hindi ? "नाम" : "Title"}
          value={fields.title}
          maxLength={LIMITS.title}
          onChange={(event) => setFields({ ...fields, title: event.target.value })}
        />
        <Field
          label={hindi ? "क़ीमत प्रति पीस (₹)" : "Price per piece (₹)"}
          value={fields.price}
          inputMode="numeric"
          error={
            priceValid
              ? null
              : hindi
                ? "शून्य से ज़्यादा क़ीमत डालें।"
                : "Enter a price above zero."
          }
          onChange={(event) => setFields({ ...fields, price: event.target.value })}
        />
        <Field
          label={hindi ? "स्टॉक में मात्रा" : "Stock quantity"}
          value={fields.stock}
          inputMode="numeric"
          maxLength={LIMITS.quantity}
          hint={
            hindi
              ? "खाली मतलब मात्रा दर्ज नहीं है। 0 मतलब स्टॉक ख़त्म।"
              : "Leave blank for unspecified quantity. Use 0 for out of stock."
          }
          onChange={(event) => setFields({ ...fields, stock: event.target.value })}
        />
        <Btn
          type="button"
          variant="forest"
          disabled={!priceValid || pending}
          onClick={() => {
            onApply({
              title: fields.title.trim(),
              price: fields.price,
              stockCount: wholeNumber(fields.stock, LIMITS.quantity),
            });
            setOpen(false);
          }}
        >
          {hindi ? "ड्राफ़्ट में बदलाव रखें" : "Apply to draft"}
        </Btn>
      </DialogContent>
    </Dialog>
  );
}

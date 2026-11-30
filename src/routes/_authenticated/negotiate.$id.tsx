import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Handshake, Loader2, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { MessageTranslation } from "@/components/shilp/MessageTranslation";
import {
  AiBadge,
  AreaField,
  Btn,
  ErrorNote,
  Field,
  Screen,
  Title,
  TopBar,
} from "@/components/shilp/ui";
import {
  ReadAloud,
  VoiceCapture,
  VoiceConfirmation,
  voiceSummary,
} from "@/components/shilp/VoiceAssist";
import { negotiate, type CoachResult } from "@/lib/ai.functions";
import { useT } from "@/lib/i18n";
import { rupees, useShilp } from "@/lib/shilp-store";
import { cleanText, LIMITS } from "@/lib/validate";
import { confirmedVoiceFields, wholeNumber } from "@/lib/voice-assistance";

const offerMessageLimit = 400;

export const Route = createFileRoute("/_authenticated/negotiate/$id")({
  head: () => ({
    meta: [
      { title: "AI Bargain Coach — ShilpSetu" },
      {
        name: "description",
        content:
          "Agree a fair price with plain-language help: a suggested counter-offer, the reasons behind it, and a ready reply.",
      },
      { property: "og:title", content: "AI Bargain Coach" },
      {
        property: "og:description",
        content: "A fair counter-offer, explained in your own language.",
      },
    ],
  }),
  component: NegotiateScreen,
});

function NegotiateScreen() {
  const { id } = Route.useParams();
  const {
    receivedInquiries,
    sentInquiries,
    products,
    language,
    draft,
    addOffer,
    acceptOffer,
    guestPreview,
  } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const runCoach = useServerFn(negotiate);

  const received = receivedInquiries.find((i) => i.id === id);
  const inquiry = received ?? sentInquiries.find((i) => i.id === id);
  const product = products.find((p) => p.id === inquiry?.productId);
  const isArtisan = Boolean(received);

  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [coach, setCoach] = useState<CoachResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voicePending, setVoicePending] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [confirmation, setConfirmation] = useState<{
    id: string;
    price: string;
    note: string;
    expectedCount: number;
  } | null>(null);
  const [sendBusy, setSendBusy] = useState(false);
  const [sendError, setSendError] = useState("");
  const [settleBusy, setSettleBusy] = useState(false);
  const [settleError, setSettleError] = useState("");
  const sending = useRef(false);
  const hindi = language === "hi";
  const perPiece = hindi ? "प्रति पीस" : "per piece";

  if (!inquiry) {
    return (
      <Screen>
        <TopBar title={t("coach.title")} />
        <Title sub={t("coach.missingBody")}>{t("coach.missingTitle")}</Title>
        <div className="px-5">
          <Link to="/orders" className="font-bold text-terracotta">
            {t("coach.backToOrders")}
          </Link>
        </div>
      </Screen>
    );
  }

  const mySide: "artisan" | "buyer" = isArtisan ? "artisan" : "buyer";
  const offers = inquiry.offers ?? [];
  const lastOffer = offers.length ? offers[offers.length - 1] : undefined;
  const otherHasOffered = offers.some((o) => o.by !== mySide);
  const waitingForReply = !!lastOffer && lastOffer.by === mySide;
  const closed = inquiry.status === "accepted" || inquiry.status === "completed";
  const canOffer = !closed && !waitingForReply && (!isArtisan || otherHasOffered);
  // The buyer names their own first price; the coach only unlocks once the
  // other side has put a price on the table and it is your turn to reply.
  const coachUnlocked = otherHasOffered && canOffer;

  const listed = inquiry.productPrice || product?.price || "0";
  const current = lastOffer?.price || inquiry.offerPrice || listed;
  const gap = Math.max(0, Number(listed) - Number(current));
  const gapPct = Number(listed) > 0 ? Math.min(100, (gap / Number(listed)) * 100) : 0;

  const ask = async () => {
    if (!coachUnlocked || busy) return;
    if (guestPreview) {
      setError("Sign in with email or Google to use the live Bargain Coach.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await runCoach({
        data: {
          title: inquiry.productTitle,
          craft: product?.craft ?? "",
          material: product?.material ?? "",
          listedPrice: String(listed),
          buyerOffer: String(current),
          quantity: inquiry.quantity || "1",
          note,
          costMaterial: isArtisan ? draft.costs.material : "",
          costLabour: isArtisan ? draft.costs.labour : "",
          costOther: isArtisan ? draft.costs.other : "",
          days: isArtisan ? draft.costs.days : "",
          language: language ?? "en",
          side: isArtisan ? "artisan" : "buyer",
        },
      });
      setCoach(res);
      setPrice(res.counterPrice);
      if (res.replyText) setNote(cleanText(res.replyText, offerMessageLimit));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("coach.failed"));
    } finally {
      setBusy(false);
    }
  };

  const offerAmount = wholeNumber(price, LIMITS.price);
  const quantity = wholeNumber(inquiry.quantity || "1", LIMITS.quantity) || 1;
  const inquiryId = inquiry.id;
  const sendOffer = async () => {
    if (!confirmation || sending.current) return;
    sending.current = true;
    setSendBusy(true);
    setSendError("");
    try {
      await addOffer(
        inquiryId,
        { id: confirmation.id, by: mySide, price: confirmation.price, note: confirmation.note },
        confirmation.expectedCount,
      );
      setConfirmation(null);
      setPrice("");
      setNote("");
      setVoiceNotice("");
      setCoach(null);
    } catch (cause) {
      setSendError(cause instanceof Error ? cause.message : "Couldn’t send this offer. Try again.");
    } finally {
      sending.current = false;
      setSendBusy(false);
    }
  };

  const settle = async () => {
    if (!lastOffer || sending.current) return;
    sending.current = true;
    setSettleBusy(true);
    setSettleError("");
    try {
      await acceptOffer(inquiryId, mySide, offers.length, lastOffer.price);
      await navigate({ to: "/orders" });
    } catch (cause) {
      setSettleError(
        cause instanceof Error
          ? cause.message
          : "Couldn’t accept this offer. Check the latest offer and try again.",
      );
    } finally {
      sending.current = false;
      setSettleBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title={t("coach.title")} />

      <div className="px-5">
        <div className="flex items-center gap-3 rounded-3xl bg-surface p-3 ring-1 ring-charcoal/8">
          {inquiry.productImage ? (
            <img
              src={inquiry.productImage}
              alt=""
              loading="lazy"
              className="h-16 w-16 shrink-0 rounded-2xl object-cover"
            />
          ) : (
            <span className="h-16 w-16 shrink-0 rounded-2xl bg-sand" />
          )}
          <div className="min-w-0">
            <p className="truncate font-extrabold">{inquiry.productTitle}</p>
            <p className="truncate text-sm opacity-65">
              {isArtisan ? inquiry.buyer : inquiry.sellerName || t("market.anArtisan")} ·{" "}
              {t("orders.qty")} {inquiry.quantity}
            </p>
          </div>
        </div>
      </div>

      <Title sub={t("coach.sub")} className="pb-3">
        {t("coach.heading")}
      </Title>

      <div className="px-5">
        <div className="rounded-3xl bg-forest p-5 text-ivory">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs tracking-[0.15em] uppercase opacity-60">{t("coach.asking")}</p>
              <p className="text-2xl font-extrabold">
                {rupees(listed)} <span className="text-xs">{perPiece}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs tracking-[0.15em] uppercase opacity-60">
                {inquiry.agreedPrice ? t("coach.agreed") : t("coach.onTable")}
              </p>
              <p className="text-2xl font-extrabold text-saffron">
                {rupees(current)} <span className="text-xs">{perPiece}</span>
              </p>
            </div>
          </div>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-ivory/15">
            <div
              className="h-full rounded-full bg-terracotta transition-all duration-700"
              style={{ width: `${100 - gapPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs opacity-70">
            {gap > 0 ? `${t("coach.gap")} ${rupees(gap)}` : t("coach.noGap")}
          </p>
        </div>
        <div className="mt-3">
          <ReadAloud
            label={hindi ? "अभी की पेशकश सुनें" : "Read current offer aloud"}
            text={voiceSummary(language, {
              title: inquiry.productTitle,
              current,
              quantity: inquiry.quantity,
              notes: [lastOffer?.note ?? ""],
            })}
          />
        </div>
      </div>

      {inquiry.offers?.length ? (
        <div className="mt-5 space-y-2 px-5">
          {inquiry.offers.map((o, idx) => (
            <div
              key={`${o.at}-${idx}`}
              className={`animate-rise max-w-[85%] rounded-2xl p-3 text-sm ${
                o.by === "buyer" ? "bg-sand" : "ml-auto bg-forest/10 ring-1 ring-forest/15"
              }`}
            >
              <p className="text-xs font-bold opacity-60">
                {o.by === "buyer" ? t("coach.buyerSaid") : t("coach.artisanSaid")}
              </p>
              <p className="text-base font-extrabold">{rupees(o.price)}</p>
              {o.note ? (
                <div className="mt-2">
                  <MessageTranslation text={o.note} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-6 space-y-4 px-5 pb-8">
        {error ? <ErrorNote message={error} onRetry={ask} onSkip={() => setError(null)} /> : null}

        {coach ? (
          <div className="animate-rise rounded-3xl bg-saffron/15 p-5 ring-1 ring-saffron/40">
            <AiBadge>{t("coach.badge")}</AiBadge>
            <p className="mt-3 text-lg font-extrabold">{coach.verdict}</p>
            <div className="mt-3 flex gap-3">
              <div className="flex-1 rounded-2xl bg-surface p-3">
                <p className="text-xs font-bold opacity-60">{t("coach.suggested")}</p>
                <p className="text-xl font-extrabold text-terracotta">
                  {rupees(coach.counterPrice)}
                </p>
              </div>
              <div className="flex-1 rounded-2xl bg-surface p-3">
                <p className="text-xs font-bold opacity-60">{t("coach.floor")}</p>
                <p className="text-xl font-extrabold">{rupees(coach.floorPrice)}</p>
              </div>
            </div>
            <ul className="mt-3 space-y-1.5">
              {coach.reasons.map((r) => (
                <li key={r} className="flex gap-2 text-sm">
                  <span className="text-terracotta">•</span>
                  <span className="opacity-80">{r}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <ReadAloud
                label={hindi ? "सुझाव सुनें" : "Read coach suggestion aloud"}
                text={voiceSummary(language, {
                  current,
                  counter: coach.counterPrice,
                  notes: [coach.verdict, ...coach.reasons, coach.replyText],
                })}
              />
            </div>
          </div>
        ) : coachUnlocked ? (
          <Btn
            variant="forest"
            onClick={ask}
            disabled={busy}
            icon={busy ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
          >
            {busy ? t("coach.thinking") : t("coach.cta")}
          </Btn>
        ) : (
          <div className="rounded-3xl border-2 border-dashed border-charcoal/15 bg-surface p-4">
            <p className="text-sm font-extrabold">✦ {t("coach.title")}</p>
            <p className="mt-1 text-xs opacity-70">
              {waitingForReply ? t("coach.waitingBody") : t("coach.firstMoveBody")}
            </p>
          </div>
        )}

        {canOffer ? (
          <>
            <Field
              label={hindi ? "आपकी क़ीमत प्रति पीस (₹)" : "Your price per piece (₹)"}
              inputMode="numeric"
              maxLength={7}
              placeholder={String(current)}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />

            <div>
              <AreaField
                label={t("coach.yourMessage")}
                value={note}
                onChange={setNote}
                rows={4}
                maxLength={offerMessageLimit}
              />
              <p className="mb-2 text-sm text-forest/80">
                {hindi
                  ? "बोलें, “450 रुपये प्रति पीस, शुक्रवार तक बना सकता हूँ।”"
                  : "Try “450 rupees per piece. I can make them by Friday.”"}
              </p>
              <VoiceCapture
                label={hindi ? "अपनी पेशकश बोलें" : "Dictate offer"}
                mode="offer"
                onPending={setVoicePending}
                onRecording={(recording) => {
                  const extracted = confirmedVoiceFields(recording);
                  setPrice(extracted.price);
                  setVoiceNotice(
                    extracted.price
                      ? ""
                      : hindi
                        ? "प्रति पीस क़ीमत लिखें।"
                        : "A clear per-piece price wasn’t found. Enter it above.",
                  );
                  setNote(cleanText(recording.text, offerMessageLimit));
                }}
              />
              {voiceNotice ? (
                <p role="status" className="mt-2 text-sm text-terracotta-deep">
                  {voiceNotice}
                </p>
              ) : null}
            </div>

            <Btn
              onClick={() => {
                if (!offerAmount) return;
                setSendError("");
                setConfirmation({
                  id: crypto.randomUUID(),
                  price: String(offerAmount),
                  note: note.trim(),
                  expectedCount: offers.length,
                });
              }}
              disabled={!offerAmount || voicePending || busy || settleBusy}
              icon={<Handshake size={20} />}
            >
              {hindi ? "पेशकश जाँचें" : "Review offer"}
            </Btn>
          </>
        ) : null}

        <VoiceConfirmation
          open={confirmation !== null}
          onClose={() => setConfirmation(null)}
          title={hindi ? "पेशकश की पुष्टि करें" : "Confirm offer"}
          description={
            hindi
              ? "यह प्रति पीस क़ीमत है। भेजने से पहले जाँचें।"
              : "Check the per-piece amount and the order total before sending."
          }
          speech={
            confirmation
              ? voiceSummary(language, {
                  price: confirmation.price,
                  quantity: String(quantity),
                  notes: [confirmation.note],
                })
              : ""
          }
          action={t("coach.send")}
          onConfirm={() => void sendOffer()}
          busy={sendBusy}
          error={sendError}
        >
          {confirmation ? (
            <div className="space-y-1 rounded-xl bg-patina p-3 wrap-anywhere">
              <p className="font-bold">
                {rupees(confirmation.price)} {perPiece}
              </p>
              <p>
                {quantity} × {rupees(confirmation.price)} ={" "}
                {rupees(quantity * Number(confirmation.price))}
              </p>
              {confirmation.note ? <p>{confirmation.note}</p> : null}
            </div>
          ) : null}
        </VoiceConfirmation>

        {settleError ? (
          <p role="alert" className="text-sm text-terracotta-deep">
            {settleError}
          </p>
        ) : null}
        {!closed && lastOffer && lastOffer.by !== mySide ? (
          <Btn
            variant="outline"
            onClick={() => void settle()}
            disabled={settleBusy}
            aria-busy={settleBusy}
            icon={<Check size={20} />}
          >
            {settleBusy ? "Accepting…" : `${t("coach.accept")} ${rupees(current)}`}
          </Btn>
        ) : inquiry.status === "accepted" ? (
          <p className="rounded-2xl bg-forest/10 p-4 text-center text-sm font-bold text-forest">
            {t("coach.settled")} {rupees(inquiry.agreedPrice || current)}
          </p>
        ) : null}

        <p className="text-xs opacity-55">{t("coach.disclaimer")}</p>
      </div>
    </Screen>
  );
}

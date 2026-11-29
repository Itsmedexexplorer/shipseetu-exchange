import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";
import { AreaField, Btn, Field, Screen, Title, TopBar } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";
import { isContact, LIMITS, toAmount } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/inquiry/$id")({
  validateSearch: (search: Record<string, unknown>) =>
    search["intent"] === "offer" ? { intent: "offer" as const } : {},
  head: () => ({
    meta: [
      { title: "Send an inquiry — ShipSeetu Exchange" },
      {
        name: "description",
        content: "Message the artisan directly about this handmade product.",
      },
      { property: "og:title", content: "Interested in this craft?" },
      { property: "og:description", content: "Send a direct inquiry to the artisan." },
    ],
  }),
  component: InquiryScreen,
});

function InquiryScreen() {
  const { id } = Route.useParams();
  const { intent } = Route.useSearch();
  const { products, addInquiry, profile, guestPreview } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const product = products.find((p) => p.id === id);
  const [form, setForm] = useState({
    name: profile.name,
    contact: "",
    qty: "1",
    offer: "",
    message: "",
  });
  const [sent, setSent] = useState(false);
  const [newId, setNewId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const nameOk = form.name.trim().length > 1;
  const contactOk = isContact(form.contact);
  const qty = Math.min(Math.max(toAmount(form.qty, LIMITS.quantity), 1), 99999);
  const valid = nameOk && contactOk;

  const send = async () => {
    if (!valid || sending) return;
    setSending(true);
    setSendError("");
    try {
      const created = await addInquiry({
        buyer: form.name.trim(),
        buyerAvatar: profile.avatar,
        buyerLocation: profile.location,
        contact: form.contact.trim(),
        productId: id,
        quantity: String(qty),
        message: form.message.trim(),
        offerPrice: form.offer,
      });
      setNewId(created);
      setSent(true);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Couldn’t send your inquiry.");
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <Screen>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center text-forest">
          <span className="grid size-16 place-items-center rounded-full bg-patina text-forest">
            <Check size={36} strokeWidth={3} />
          </span>
          <h1 className="mt-6 text-3xl font-extrabold">
            {guestPreview ? "Inquiry preview saved" : "Inquiry sent"}
          </h1>
          <p className="mt-2 text-ivory/70">They will get back to you on the contact you shared.</p>
          <div className="mt-10 w-full space-y-2">
            {newId && form.offer.replace(/[^\d]/g, "") ? (
              <p className="mb-3 rounded-2xl bg-patina p-3 text-sm text-forest">
                {t("inquiry.coachAfterReply")}
              </p>
            ) : null}
            <Btn
              variant="primary"
              onClick={() => navigate({ to: "/orders", search: { view: "sent" } })}
            >
              See inquiries
            </Btn>
            <Link to="/market" className="block py-2 text-sm text-forest/75 underline">
              Keep exploring crafts
            </Link>
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title={intent === "offer" ? t("product.makeOffer") : t("detail.contact")} />
      <Title sub={product ? `About: ${product.title}` : undefined}>Interested in this craft?</Title>

      <div className="space-y-4 px-5">
        <Field
          label="Your name"
          maxLength={LIMITS.name}
          error={form.name && !nameOk ? "Please enter your full name." : null}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Field
          label="Phone / Email"
          maxLength={LIMITS.contact}
          error={form.contact && !contactOk ? "Enter a valid phone number or email." : null}
          value={form.contact}
          onChange={(e) => setForm({ ...form, contact: e.target.value })}
        />
        <Field
          label="Quantity"
          inputMode="numeric"
          maxLength={LIMITS.quantity}
          value={form.qty}
          onChange={(e) => setForm({ ...form, qty: e.target.value })}
        />
        <Field
          label={t("inquiry.offerLabel")}
          autoFocus={intent === "offer"}
          hint={t("inquiry.offerHint")}
          inputMode="numeric"
          maxLength={LIMITS.price}
          placeholder={product?.price ?? ""}
          value={form.offer}
          onChange={(e) => setForm({ ...form, offer: e.target.value })}
        />
        <div
          className={`rounded-3xl border-2 p-4 transition-colors ${
            form.offer.replace(/[^\d]/g, "")
              ? "border-saffron bg-saffron/15"
              : "border-dashed border-charcoal/15 bg-white"
          }`}
        >
          <p className="text-sm font-extrabold">✦ {t("coach.title")}</p>
          <p className="mt-1 text-xs opacity-70">{t("inquiry.coachAfterReply")}</p>
        </div>

        <AreaField
          label="Message"
          value={form.message}
          onChange={(v) => setForm({ ...form, message: v })}
          rows={4}
        />
        <p className="text-xs opacity-55">
          No payment happens here. The artisan contacts you directly.
        </p>
      </div>

      <div className="mt-auto px-5 pt-8 pb-8">
        {sendError ? (
          <p role="alert" className="mb-2 text-sm text-terracotta-deep">
            {sendError}
          </p>
        ) : null}
        <Btn disabled={!valid || sending} onClick={() => void send()}>
          {sending ? "Sending…" : "Send Inquiry"}
        </Btn>
      </div>
    </Screen>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { LiveDictation } from "@/components/shilp/LiveDictation";
import { AreaField, Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { ReadAloud, VoiceConfirmation, voiceSummary } from "@/components/shilp/VoiceAssist";
import { understandArtisan, type ArtisanCommand } from "@/lib/artisan-ai.functions";
import { rupees, useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({ meta: [{ title: "Artisan assistant · ShilpSetu" }] }),
  component: Assistant,
});

function Assistant() {
  const { myProducts, receivedInquiries, language, guestPreview, setProductStock } = useShilp();
  const ask = useServerFn(understandArtisan);
  const [text, setText] = useState("");
  const [command, setCommand] = useState<ArtisanCommand | null>(null);
  const [busy, setBusy] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const hi = language === "hi";
  const product = myProducts.find(
    (item) => item.id === command?.productId && item.status !== "draft",
  );
  const count = command?.quantity ? Number(command.quantity) : null;
  const open = receivedInquiries.filter((item) => !["completed", "accepted"].includes(item.status));
  const agreed = receivedInquiries.filter(
    (item) => item.agreedPrice && ["accepted", "completed"].includes(item.status),
  );
  const total = agreed.reduce(
    (sum, item) => sum + (Number(item.agreedPrice) || 0) * (Number(item.quantity) || 0),
    0,
  );

  const choose = (action: ArtisanCommand["action"]) => {
    setError("");
    setCommand({ action, productId: "", quantity: "" });
  };
  async function submit() {
    if (busy || dictating || !text.trim()) return;
    setBusy(true);
    setError("");
    setCommand(null);
    try {
      setCommand(
        await ask({
          data: {
            text: text.trim(),
            items: myProducts
              .slice(0, 80)
              .map(({ id, title }) => ({ id, title: title.slice(0, 120) })),
          },
        }),
      );
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message !== "Server Error"
          ? cause.message
          : "Couldn’t understand the request. Try a shortcut below.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!product || count === null || busy) return;
    setBusy(true);
    setError("");
    try {
      await setProductStock(product, count > 0 ? "published" : "soldout", count);
      setConfirm(false);
      choose("inventory");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t save stock.");
    } finally {
      setBusy(false);
    }
  }
  const answer =
    command?.action === "inventory"
      ? hi
        ? `आपकी ${myProducts.length} लिस्टिंग हैं।`
        : `You have ${myProducts.length} listings. Open inventory to check their stock.`
      : command?.action === "orders"
        ? hi
          ? `${open.length} पूछताछ खुली हैं।`
          : `You have ${open.length} open inquiries. Open orders to see their status.`
        : command?.action === "earnings"
          ? hi
            ? `सहमत ऑर्डर का मूल्य ${rupees(total)} है। भुगतान यहाँ दर्ज नहीं होते।`
            : `${rupees(total)} in agreed orders. ShilpSetu doesn’t track payment receipts, so this is order value.`
          : "";
  return (
    <Screen>
      <TopBar title={hi ? "कारीगर सहायक" : "Artisan assistant"} />
      <Title
        sub={
          hi
            ? "स्टॉक, ऑर्डर या लिस्टिंग के बारे में पूछें।"
            : "Ask about stock, orders or a listing. Changes need your confirmation."
        }
      >
        {hi ? "मैं क्या करूँ?" : "How can I help?"}
      </Title>
      <div className="space-y-4 px-5 pb-8">
        <LiveDictation
          onText={(value) => setText(value.slice(0, 600))}
          onActive={setDictating}
          disabled={busy}
        />
        <AreaField
          label={hi ? "आपका सवाल" : "Your question"}
          value={text}
          onChange={setText}
          maxLength={600}
          rows={3}
        />
        {guestPreview ? (
          <p className="text-sm text-forest/75">
            {hi
              ? "लाइव सहायक के लिए साइन इन करें।"
              : "Sign in to ask the live assistant. The shortcuts below use this tab’s data."}
          </p>
        ) : (
          <Btn
            type="button"
            variant="forest"
            disabled={busy || dictating || !text.trim()}
            onClick={() => void submit()}
          >
            {busy ? "Checking…" : hi ? "पूछें" : "Ask assistant"}
          </Btn>
        )}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["inventory", hi ? "स्टॉक" : "Inventory"],
              ["orders", hi ? "ऑर्डर" : "Orders"],
              ["earnings", hi ? "ऑर्डर का मूल्य" : "Order value"],
            ] as const
          ).map(([action, label]) => (
            <button
              key={action}
              type="button"
              disabled={busy}
              onClick={() => choose(action)}
              className="press min-h-11 rounded-full border border-forest/25 px-3 text-sm font-semibold"
            >
              {label}
            </button>
          ))}
        </div>
        {error && !confirm ? (
          <p role="alert" className="text-sm text-terracotta-deep">
            {error}
          </p>
        ) : null}
        {answer ? (
          <section className="space-y-2 rounded-xl bg-patina p-3">
            <p role="status">{answer}</p>
            <ReadAloud text={answer} label={hi ? "सुनें" : "Read answer aloud"} />
          </section>
        ) : null}
        {command?.action === "inventory" ? (
          <Link to="/catalog" className="inline-flex min-h-11 items-center font-bold underline">
            {hi ? "सूची खोलें" : "Open inventory"}
          </Link>
        ) : null}
        {command?.action === "orders" || command?.action === "earnings" ? (
          <Link
            to="/orders"
            search={{ view: "received" }}
            className="inline-flex min-h-11 items-center font-bold underline"
          >
            {hi ? "ऑर्डर खोलें" : "Open orders"}
          </Link>
        ) : null}
        {command?.action === "listing" ? (
          <Link to="/catalog" className="inline-flex min-h-11 items-center font-bold underline">
            {hi ? "लिस्टिंग खोलें" : "Open listings"}
          </Link>
        ) : null}
        {command?.action === "stock" ? (
          product && count !== null ? (
            <Btn type="button" variant="outline" onClick={() => setConfirm(true)}>
              {hi ? "स्टॉक बदलाव जाँचें" : "Review stock change"}
            </Btn>
          ) : (
            <p role="status">
              {hi
                ? "सटीक नाम और नया स्टॉक बताएं।"
                : "Give the exact listing name and the new total stock."}
            </p>
          )
        ) : null}
        {command?.action === "unknown" ? (
          <p role="status">
            {hi
              ? "ऊपर किसी विकल्प को चुनें।"
              : "Choose a shortcut or ask for stock, orders, or order value."}
          </p>
        ) : null}
        <VoiceConfirmation
          open={confirm}
          onClose={() => setConfirm(false)}
          title={hi ? "स्टॉक की पुष्टि करें" : "Confirm stock change"}
          description={
            hi ? "सहेजने से पहले मात्रा जाँचें।" : "Verify the listing and quantity before saving."
          }
          speech={product ? voiceSummary(language, { title: product.title, stock: count }) : ""}
          action={hi ? "स्टॉक सहेजें" : "Save stock"}
          onConfirm={() => void save()}
          busy={busy}
          error={error}
        >
          <p className="rounded-xl bg-patina p-3 font-semibold wrap-anywhere">
            {product?.title} · {count}
          </p>
        </VoiceConfirmation>
      </div>
    </Screen>
  );
}

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Mic } from "lucide-react";
import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Btn, Field } from "@/components/shilp/ui";
import {
  ReadAloud,
  VoiceCapture,
  voiceButtonClass,
  voiceDialogClass,
  voiceSummary,
} from "@/components/shilp/VoiceAssist";
import { useShilp, type Product } from "@/lib/shilp-store";
import { haptic } from "@/lib/haptics";
import { LIMITS } from "@/lib/validate";
import { stockVoiceFields, wholeNumber } from "@/lib/voice-assistance";

type StockStatus = "published" | "soldout";

export function StockVoiceDialog({
  product,
  onSaved,
}: {
  product: Product;
  onSaved: (status: StockStatus) => void;
}) {
  const { language, setProductStock } = useShilp();
  const hindi = language === "hi";
  const [snapshot, setSnapshot] = useState<Product | null>(null);
  const [status, setStatus] = useState<StockStatus>("published");
  const [count, setCount] = useState("");
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const saving = useRef(false);
  const parsedCount = wholeNumber(count, LIMITS.quantity);
  const stock = status === "soldout" ? 0 : parsedCount;
  const valid = status === "soldout" || !count || (parsedCount !== null && parsedCount > 0);
  const changed =
    snapshot && (snapshot.status !== status || (snapshot.stockCount ?? null) !== stock);

  async function save() {
    if (!snapshot || !valid || !changed || pending || saving.current) return;
    saving.current = true;
    setBusy(true);
    setMessage("");
    try {
      await setProductStock(snapshot, status, stock);
      setSnapshot(null);
      onSaved(status);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn’t save stock. Try again.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={snapshot !== null}
      onOpenChange={(open) => {
        if (saving.current) return;
        if (open) {
          setStatus(product.status === "soldout" ? "soldout" : "published");
          setCount(product.stockCount ? String(product.stockCount) : "");
          setMessage("");
          setPending(false);
          setSnapshot(product);
        } else setSnapshot(null);
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className={voiceButtonClass} onClick={() => haptic()}>
          <Mic size={16} aria-hidden="true" /> {hindi ? "स्टॉक बदलें" : "Update stock"}
        </button>
      </DialogTrigger>
      <DialogContent className={voiceDialogClass}>
        <DialogTitle>{hindi ? "स्टॉक बदलें" : "Update stock"}</DialogTitle>
        <DialogDescription className="text-forest/80 wrap-anywhere">
          {product.title}
        </DialogDescription>
        <p className="text-sm">
          {hindi
            ? "बोलें, “स्टॉक पाँच करें” या “स्टॉक ख़त्म है।” सहेजने से पहले नीचे जाँचें।"
            : "Say “Set stock to five” or “Mark out of stock.” Check the change before saving."}
        </p>
        <VoiceCapture
          label={hindi ? "स्टॉक बदलाव बोलें" : "Speak stock change"}
          mode="stock"
          onPending={setPending}
          onRecording={(recording) => {
            const command = stockVoiceFields(recording);
            const conflicting =
              (command.availability === "soldout" && (command.stock ?? 0) > 0) ||
              (command.availability === "available" && command.stock === 0);
            if (conflicting || (command.stock === null && !command.availability)) {
              setMessage(
                hindi
                  ? "स्टॉक स्पष्ट नहीं है। कुल मात्रा डालें।"
                  : "Stock was unclear. Enter the new total or choose availability.",
              );
              return;
            }
            const available =
              command.stock === null ? command.availability === "available" : command.stock > 0;
            setStatus(available ? "published" : "soldout");
            if (!available) setCount("");
            else if (command.stock !== null) setCount(String(command.stock));
            setMessage("");
          }}
        />
        <div>
          <div className="block text-sm font-semibold">
            {hindi ? "उपलब्धता" : "Availability"}
            <Select
              value={status}
              disabled={busy}
              onValueChange={(value) => setStatus(value === "soldout" ? "soldout" : "published")}
            >
              <SelectTrigger className="mt-1" aria-label={hindi ? "उपलब्धता" : "Availability"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="published">{hindi ? "उपलब्ध" : "Available"}</SelectItem>
                <SelectItem value="soldout">{hindi ? "स्टॉक ख़त्म" : "Out of stock"}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {status === "published" ? (
            <div className="mt-3">
              <Field
                label={hindi ? "स्टॉक में मात्रा" : "Stock quantity"}
                inputMode="numeric"
                maxLength={LIMITS.quantity}
                value={count}
                disabled={busy}
                onChange={(event) => {
                  setCount(event.target.value);
                  if (event.target.value === "0") setStatus("soldout");
                }}
                hint={
                  hindi
                    ? "मात्रा दर्ज न करने के लिए खाली छोड़ें।"
                    : "Leave blank if you don’t track quantity."
                }
              />
            </div>
          ) : null}
        </div>
        <ReadAloud
          text={voiceSummary(language, { title: product.title, stock })}
          label={hindi ? "बदलाव सुनें" : "Read stock change aloud"}
        />
        {message ? (
          <p role="alert" className="text-sm text-terracotta-deep">
            {message}
          </p>
        ) : null}
        <Btn
          type="button"
          variant="forest"
          disabled={!valid || !changed || pending || busy}
          onClick={() => {
            haptic();
            void save();
          }}
        >
          {busy
            ? hindi
              ? "सहेज रहे हैं…"
              : "Saving…"
            : hindi
              ? "स्टॉक बदलाव की पुष्टि करें"
              : "Confirm stock update"}
        </Btn>
      </DialogContent>
    </Dialog>
  );
}

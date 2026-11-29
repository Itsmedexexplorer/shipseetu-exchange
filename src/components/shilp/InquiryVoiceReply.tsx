import { MessageCircle } from "lucide-react";
import { useRef, useState } from "react";
import { AreaField } from "@/components/shilp/ui";
import {
  ReadAloud,
  VoiceCapture,
  VoiceConfirmation,
  voiceButtonClass,
} from "@/components/shilp/VoiceAssist";
import { useShilp } from "@/lib/shilp-store";
import { cleanText, LIMITS } from "@/lib/validate";

export function InquiryVoiceReply({ id, productTitle }: { id: string; productTitle: string }) {
  const { language, replyToInquiry } = useShilp();
  const hindi = language === "hi";
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const sending = useRef(false);
  const request = useRef<{ id: string; text: string } | null>(null);
  const text = message.trim();

  async function send() {
    if (!text || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    if (request.current?.text !== text) request.current = { id: crypto.randomUUID(), text };
    try {
      await replyToInquiry(id, request.current.id, text);
      request.current = null;
      setMessage("");
      setConfirming(false);
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t send this reply. Try again.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-forest/16 bg-ivory p-3">
      <AreaField
        label={hindi ? "खरीदार को जवाब" : "Reply to buyer"}
        value={message}
        onChange={(value) => {
          setMessage(value);
          setSent(false);
        }}
        rows={3}
      />
      <VoiceCapture
        label={hindi ? "जवाब बोलें" : "Dictate reply"}
        onPending={setPending}
        onRecording={({ text: spoken }) => {
          setMessage((previous) =>
            cleanText([previous, spoken].filter(Boolean).join(" "), LIMITS.message),
          );
          setSent(false);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <ReadAloud text={text} label={hindi ? "जवाब सुनें" : "Read reply aloud"} />
        <button
          type="button"
          className={voiceButtonClass}
          disabled={!text || pending}
          onClick={() => {
            setError("");
            setConfirming(true);
          }}
        >
          <MessageCircle size={16} aria-hidden="true" /> {hindi ? "जवाब जाँचें" : "Review reply"}
        </button>
      </div>
      {sent ? (
        <p role="status" className="text-sm font-semibold">
          {hindi ? "जवाब भेजा गया।" : "Reply sent."}
        </p>
      ) : null}
      <VoiceConfirmation
        open={confirming}
        onClose={() => setConfirming(false)}
        title={hindi ? "जवाब की पुष्टि करें" : "Confirm reply"}
        description={
          hindi
            ? "यह जवाब खरीदार को भेजा जाएगा।"
            : "This reply will be visible to the buyer on their inquiry."
        }
        speech={text}
        action={hindi ? "जवाब भेजें" : "Send reply"}
        onConfirm={() => void send()}
        busy={busy}
        error={error}
      >
        <div className="space-y-1 rounded-xl bg-patina p-3 wrap-anywhere">
          <p className="font-bold">{productTitle}</p>
          <p>{text}</p>
        </div>
      </VoiceConfirmation>
    </div>
  );
}

import { Camera, CircleUserRound, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { fileToAvatar } from "@/lib/image";
import { cn } from "@/lib/utils";

export function AvatarPicker({
  value,
  onChange,
  name,
  size = "lg",
  label = "Change photo",
  removeLabel = "Remove photo",
}: {
  value?: string;
  onChange: (dataUrl: string) => void;
  name?: string;
  size?: "sm" | "lg";
  label?: string;
  removeLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const box = size === "lg" ? "size-20" : "size-16";

  const pick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await fileToAvatar(file));
      toast.success("Photo updated");
    } catch {
      toast.error("Could not use that image");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => input.current?.click()}
          aria-label={label}
          className={cn(
            "press grid place-items-center overflow-hidden rounded-full bg-ivory text-forest ring-1 ring-forest/20",
            box,
            busy && "opacity-60",
          )}
        >
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : name ? (
            <span className="font-display text-3xl font-extrabold">
              {name.trim().charAt(0).toUpperCase()}
            </span>
          ) : (
            <CircleUserRound size={26} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
        <span className="pointer-events-none absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-forest text-ivory ring-2 ring-ivory">
          <Camera size={13} aria-hidden="true" />
        </span>
      </div>

      <div className="min-w-0">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="press min-h-11 rounded-full border border-forest/25 px-3.5 text-sm font-semibold text-forest"
        >
          {label}
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="press flex min-h-11 items-center gap-1.5 text-xs font-semibold text-terracotta-deep"
          >
            <Trash2 size={13} /> {removeLabel}
          </button>
        ) : null}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

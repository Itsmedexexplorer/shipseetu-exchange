import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AudioLines,
  Check,
  Copy,
  PackageOpen,
  QrCode,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Btn, Screen } from "@/components/shilp/ui";
import { prettyUrl, productUrl, qrUrl } from "@/lib/share";
import { rupees, useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/published")({
  validateSearch: (search: Record<string, unknown>) => ({
    id: typeof search["id"] === "string" ? search["id"] : "",
  }),
  head: () => ({ meta: [{ title: "Listing complete · ShipSeetu Exchange" }] }),
  component: PublishedScreen,
});

function PublishedScreen() {
  const { id } = Route.useSearch();
  const { myProducts, resetDraft, guestPreview } = useShilp();
  const navigate = useNavigate();
  const product = myProducts.find((item) => item.id === id);
  const [showQr, setShowQr] = useState(false);
  const url = !guestPreview && product ? productUrl(product.id) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn’t copy the link.");
    }
  }

  function share() {
    const message = `${product?.title ?? "My craft"} — ${rupees(product?.price ?? 0)}
${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <Screen>
      <main className="flex flex-1 flex-col px-5 pt-10 pb-8 text-forest sm:px-7">
        <div className="text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-patina">
            <Check size={30} strokeWidth={2} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[clamp(2.15rem,7vw,3rem)] leading-tight font-bold">
            {guestPreview ? "Preview saved" : "Listing published"}
          </h1>
          {guestPreview ? (
            <p className="mt-1 text-sm text-forest/78">Your preview is visible in this tab.</p>
          ) : null}
        </div>

        {product ? (
          <Link
            to="/product/$id"
            params={{ id: product.id }}
            className="press mt-6 flex min-w-0 items-center gap-3 rounded-2xl border border-forest/16 bg-white/62 p-3"
          >
            {product.image ? (
              <img
                src={product.image}
                alt=""
                className="size-16 shrink-0 rounded-xl object-cover"
              />
            ) : null}
            <span className="min-w-0">
              <span className="block truncate font-bold">{product.title}</span>
              <span className="text-sm text-terracotta-deep">{rupees(product.price)}</span>
            </span>
          </Link>
        ) : null}

        {url ? (
          <div className="mt-4 rounded-2xl bg-patina p-3">
            <a
              href={url}
              className="block truncate px-1 text-sm font-semibold underline underline-offset-4"
            >
              {prettyUrl(url)}
            </a>
            <div className="mt-2 flex flex-wrap gap-2">
              <ShareAction Icon={Share2} onClick={share}>
                WhatsApp
              </ShareAction>
              <ShareAction Icon={Copy} onClick={() => void copy()}>
                Copy
              </ShareAction>
              <ShareAction
                Icon={QrCode}
                onClick={() => setShowQr((open) => !open)}
                expanded={showQr}
              >
                QR code
              </ShareAction>
            </div>
            {showQr ? (
              <img
                src={qrUrl(url, 180)}
                alt="Listing QR code"
                width={180}
                height={180}
                className="mx-auto mt-3 rounded-xl"
              />
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto space-y-2 pt-7">
          <Btn
            variant="forest"
            icon={<AudioLines size={19} aria-hidden="true" />}
            onClick={() => {
              resetDraft();
              void navigate({ to: "/voice" });
            }}
          >
            Start another listing
          </Btn>
          <Link
            to="/catalog"
            className="press mx-auto flex min-h-11 w-fit items-center gap-2 px-3 text-sm font-semibold underline underline-offset-4"
          >
            <PackageOpen size={17} aria-hidden="true" /> View inventory
          </Link>
        </div>
      </main>
    </Screen>
  );
}

function ShareAction({
  Icon,
  children,
  onClick,
  expanded,
}: {
  Icon: LucideIcon;
  children: string;
  onClick: () => void;
  expanded?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-forest/23 bg-ivory px-3 text-sm font-semibold"
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" /> {children}
    </button>
  );
}

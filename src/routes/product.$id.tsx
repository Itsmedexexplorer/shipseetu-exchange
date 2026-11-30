import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  AudioLines,
  Box,
  Copy,
  Handshake,
  ImageOff,
  MapPin,
  MessageCircle,
  PackageCheck,
  PackageX,
  QrCode,
  Share2,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, WorkspaceHeading } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { validateListingSearch } from "@/lib/listing-search";
import { prettyUrl, productUrl } from "@/lib/share";
import { CraftQr } from "@/components/shilp/CraftQr";
import { ContentTranslation } from "@/components/shilp/MessageTranslation";
import { rupees, useShilp } from "@/lib/shilp-store";
import { useStockStatus } from "@/lib/use-stock-status";

export const Route = createFileRoute("/product/$id")({
  validateSearch: validateListingSearch,
  head: () => ({
    meta: [
      { title: "Handmade craft by a ShilpSetu artisan" },
      {
        name: "description",
        content: "A handmade product listing with artisan story, materials and direct inquiry.",
      },
      { property: "og:title", content: "Handmade craft — ShilpSetu" },
      {
        property: "og:description",
        content: "Made by hand. Contact the artisan directly.",
      },
    ],
  }),
  component: BuyerView,
});

function BuyerView() {
  const { id } = Route.useParams();
  const { from, filters } = Route.useSearch();
  const {
    marketProducts,
    marketStatus,
    retryMarket,
    role,
    myProducts,
    deleteProduct,
    guestPreview,
  } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const [qr, setQr] = useState(false);
  const stock = useStockStatus();
  const [deleting, setDeleting] = useState(false);
  const removeListing = async () => {
    if (deleting || stock.saving || !window.confirm(t("detail.confirmDelete"))) return;
    setDeleting(true);
    try {
      await deleteProduct(id);
      await navigate({ to: "/catalog" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn’t remove this listing.");
    } finally {
      setDeleting(false);
    }
  };
  const product =
    marketProducts.find((item) => item.id === id) ?? myProducts.find((item) => item.id === id);
  const isMine = myProducts.some((item) => item.id === id);
  const returnTo = from ?? (isMine ? "catalog" : "market");
  const back = returnTo === "catalog" ? { to: "/catalog" as const } : { to: "/market" as const };
  const canShare = Boolean(product && product.status !== "draft" && !(guestPreview && isMine));

  if (!product) {
    const loading = marketStatus === "loading";
    return (
      <main
        id="workspace-content"
        tabIndex={-1}
        className="mx-auto flex min-h-[60dvh] w-full max-w-md flex-col justify-center gap-4 px-5 text-forest"
      >
        {loading ? (
          <p role="status" className="text-center text-forest/75">
            {t("market.loading")}
          </p>
        ) : (
          <>
            <Empty
              title={t(marketStatus === "unavailable" ? "market.loadError" : "detail.unavailable")}
              body={t(
                marketStatus === "unavailable" ? "market.loadErrorBody" : "detail.unavailableBody",
              )}
            />
            {marketStatus === "unavailable" ? (
              <Btn variant="forest" onClick={retryMarket}>
                {t("market.retry")}
              </Btn>
            ) : null}
            <Link
              {...back}
              search={filters ?? {}}
              className="press mx-auto flex min-h-11 items-center justify-center font-bold underline underline-offset-4"
            >
              {t(returnTo === "catalog" ? "studio.inventory" : "journey.browse")}
            </Link>
          </>
        )}
      </main>
    );
  }

  const url = productUrl(product.id);
  const seller = product.seller;
  const soldOut = product.status === "soldout";
  const details = [
    { key: "detail.material", value: product.material },
    { key: "market.byCraft", value: product.craft },
    {
      key: "detail.available",
      value: soldOut
        ? t("catalog.soldout")
        : product.status === "draft"
          ? t("catalog.drafts")
          : product.stockCount == null
            ? t("detail.inStock")
            : `${t("detail.inStock")} · ${product.stockCount}`,
    },
  ].filter(({ value }) => value);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("detail.copied"));
    } catch {
      toast.error(t("detail.copyError"));
    }
  };

  const share = async () => {
    if (!navigator.share) {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: product.title, text: product.description, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  };

  const inquiry = (offer = false) => {
    void navigate({ to: "/inquiry/$id", params: { id }, search: offer ? { intent: "offer" } : {} });
  };

  return (
    <main id="workspace-content" tabIndex={-1} className="workspace-content">
      <WorkspaceHeading title={product.title} art="product" />
      <div className="workspace-body">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link
            {...back}
            search={filters ?? {}}
            className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/22 px-3 text-sm font-semibold"
          >
            <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
            {t(returnTo === "catalog" ? "studio.inventory" : "market.name")}
          </Link>
          {canShare ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void share()}
                title={t("detail.share")}
                aria-label={t("detail.share")}
                className="press grid size-11 place-items-center rounded-full border border-forest/22"
              >
                <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void copy()}
                title={t("detail.copy")}
                aria-label={t("detail.copy")}
                className="press grid size-11 place-items-center rounded-full border border-forest/22"
              >
                <Copy size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setQr((previous) => !previous)}
                aria-controls="product-share-qr"
                aria-expanded={qr}
                title={t("detail.qr")}
                aria-label={t("detail.qr")}
                className={`press grid size-11 place-items-center rounded-full border border-forest/22 ${qr ? "bg-patina" : ""}`}
              >
                <QrCode size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="grid min-w-0 gap-6 desktop:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] desktop:gap-10">
          <div className="self-start">
            <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[1.5rem] bg-sand">
              {product.image ? (
                <img
                  src={product.image}
                  alt={product.title}
                  fetchPriority="high"
                  className="absolute inset-0 size-full object-contain"
                />
              ) : (
                <span className="flex flex-col items-center gap-2 text-sm text-forest/75">
                  <ImageOff size={28} strokeWidth={1.5} aria-hidden="true" /> {t("market.noPhoto")}
                </span>
              )}
            </div>
            <div
              id="product-share-qr"
              hidden={!qr || !canShare}
              className="mt-3 rounded-2xl border border-forest/16 bg-patina px-4 py-4 text-center"
            >
              {qr && canShare ? (
                <>
                  <CraftQr url={`${url}#craft-passport`} label="QR code for the craft passport" />
                  <a
                    href={url}
                    className="mt-2 block break-all text-sm font-semibold underline underline-offset-4"
                  >
                    {prettyUrl(url)}
                  </a>
                </>
              ) : null}
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <header>
              <p className="mt-2 text-2xl font-bold text-terracotta-deep tabular-nums">
                {rupees(product.price)}
              </p>
            </header>

            {product.description ? (
              <p className="max-w-prose whitespace-pre-line text-base leading-relaxed text-forest/83 [overflow-wrap:anywhere]">
                {product.description}
              </p>
            ) : null}
            <dl className="divide-y divide-forest/13 border-y border-forest/13">
              {details.map(({ key, value }) => (
                <div
                  key={key}
                  className="grid grid-cols-[minmax(5rem,1fr)_2fr] gap-3 py-2.5 text-sm"
                >
                  <dt className="text-forest/75">{t(key)}</dt>
                  <dd className="break-words font-semibold">{value}</dd>
                </div>
              ))}
            </dl>

            <ContentTranslation
              listing
              texts={[product.title, product.description, product.material, product.craft].filter(
                (value) => value?.trim(),
              )}
            />

            <div className="flex items-center gap-3 rounded-2xl bg-patina p-3">
              {seller?.avatar ? (
                <img
                  src={seller.avatar}
                  alt=""
                  className="size-12 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-ivory font-bold"
                  aria-hidden="true"
                >
                  <AudioLines size={22} strokeWidth={1.7} />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs text-forest/75">{t("detail.maker")}</p>
                <p className="break-words font-bold">{seller?.name || t("market.anArtisan")}</p>
                {seller?.location ? (
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-forest/75">
                    <MapPin size={14} className="shrink-0" aria-hidden="true" /> {seller.location}
                  </p>
                ) : null}
              </div>
            </div>

            {product.status !== "draft" ? (
              <section
                id="craft-passport"
                aria-labelledby="passport-heading"
                className="scroll-mt-4 rounded-2xl border border-forest/18 bg-surface p-4"
              >
                <h2 id="passport-heading" className="font-brand text-xl">
                  Craft passport
                </h2>
                <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                  {[
                    ["Artisan", seller?.name],
                    ["Product origin", seller?.productOrigin],
                    ["Material", product.material],
                    ["Craftsmanship", product.craft],
                    ["Verification", "Artisan-provided · not independently verified"],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-forest/75">{label}</dt>
                      <dd className="font-semibold wrap-anywhere">{value || "Not provided"}</dd>
                    </div>
                  ))}
                </dl>
                {seller?.story ? (
                  <p className="mt-3 border-t border-forest/15 pt-3 text-sm whitespace-pre-wrap wrap-anywhere">
                    {seller.story}
                  </p>
                ) : null}
              </section>
            ) : null}

            <div className="space-y-2">
              {isMine ? (
                <>
                  <Btn
                    variant="forest"
                    icon={
                      soldOut ? (
                        <PackageCheck size={19} aria-hidden="true" />
                      ) : (
                        <PackageX size={19} aria-hidden="true" />
                      )
                    }
                    onClick={() => void stock.save(id, soldOut ? "published" : "soldout")}
                    disabled={stock.saving || deleting}
                    aria-busy={stock.saving}
                  >
                    {t(
                      stock.saving
                        ? "detail.stockSaving"
                        : soldOut
                          ? "detail.backInStock"
                          : "detail.markSoldOut",
                    )}
                  </Btn>
                  {stock.failed ? (
                    <p role="alert" className="text-sm font-semibold text-terracotta-deep">
                      {t("detail.stockSaveFailed")}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    disabled={deleting || stock.saving}
                    className="press mx-auto flex min-h-11 items-center gap-2 font-semibold text-terracotta-deep"
                    onClick={() => void removeListing()}
                  >
                    <Trash2 size={17} aria-hidden="true" /> {t("detail.delete")}
                  </button>
                </>
              ) : soldOut ? (
                <p className="rounded-full bg-sand py-3 text-center font-semibold">
                  {t("catalog.soldout")}
                </p>
              ) : (
                <>
                  {role === "org" ? (
                    <Btn
                      variant="forest"
                      icon={<Box size={19} aria-hidden="true" />}
                      onClick={() => void navigate({ to: "/bulk/$id", params: { id } })}
                    >
                      {t("bulk.cta")}
                    </Btn>
                  ) : (
                    <Btn
                      variant="forest"
                      icon={<MessageCircle size={19} aria-hidden="true" />}
                      onClick={() => inquiry()}
                    >
                      {t("detail.contact")}
                    </Btn>
                  )}
                  <Btn
                    variant="outline"
                    icon={<Handshake size={19} aria-hidden="true" />}
                    onClick={() => inquiry(true)}
                  >
                    {t("product.makeOffer")}
                  </Btn>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

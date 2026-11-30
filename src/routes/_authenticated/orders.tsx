import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, Check, Handshake, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MessageTranslation } from "@/components/shilp/MessageTranslation";
import { BottomNav } from "@/components/shilp/BottomNav";
import { InquiryVoiceReply } from "@/components/shilp/InquiryVoiceReply";
import { ReadAloud, voiceButtonClass, voiceSummary } from "@/components/shilp/VoiceAssist";
import { Empty, WorkspaceHeading } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { rupees, useShilp, type Inquiry } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/orders")({
  validateSearch: (search: Record<string, unknown>) =>
    search["view"] === "sent" || search["view"] === "received" ? { view: search["view"] } : {},
  head: () => ({
    meta: [
      { title: "Orders & Inquiries — ShilpSetu" },
      {
        name: "description",
        content: "Track buyer inquiries from new to contacted to completed.",
      },
      { property: "og:title", content: "Orders & Inquiries" },
      { property: "og:description", content: "Every buyer who reached out to you." },
    ],
  }),
  component: OrdersScreen,
});

const tabs: { key: Inquiry["status"]; label: string }[] = [
  { key: "new", label: "orders.new" },
  { key: "contacted", label: "orders.contacted" },
  { key: "completed", label: "orders.completed" },
];

const statusStyle: Record<Inquiry["status"], string> = {
  new: "bg-sand text-forest",
  negotiating: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  contacted: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  accepted: "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200",
  completed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
};

function OrdersScreen() {
  const {
    receivedInquiries,
    sentInquiries,
    setInquiryStatus,
    role,
    language,
    unreadOrders,
    markOrderRead,
  } = useShilp();
  const t = useT();
  const { view } = Route.useSearch();
  const isBuyer = view ? view === "sent" : role !== "artisan";
  const [tab, setTab] = useState<Inquiry["status"]>("new");
  const [replyId, setReplyId] = useState<string | null>(null);
  const hindi = language === "hi";

  const source = isBuyer ? sentInquiries : receivedInquiries;
  // Negotiations sit with new inquiries; settled deals sit with completed ones.
  const group = (s: Inquiry["status"]) =>
    s === "negotiating" ? "new" : s === "accepted" ? "completed" : s;
  const list = isBuyer ? source : source.filter((i) => group(i.status) === tab);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const updateStatus = async (id: string, status: "contacted" | "completed") => {
    if (updatingId) return;
    setUpdatingId(id);
    try {
      await setInquiryStatus(id, status);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn’t update this inquiry.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <main id="workspace-content" tabIndex={-1} className="workspace-content">
      <WorkspaceHeading title={isBuyer ? t("orders.sentTitle") : t("orders.title")} art="orders">
        <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold">
          <Link
            to="/orders"
            search={{ view: "received" }}
            aria-current={!isBuyer ? "page" : undefined}
            className={`press inline-flex min-h-11 items-center ${!isBuyer ? "underline underline-offset-4" : "text-forest/75"}`}
          >
            {t("orders.received")}
            {receivedInquiries.some(({ id }) => unreadOrders[id]) ? (
              <Bell size={14} className="ml-1.5" aria-label={t("orders.updates")} />
            ) : null}
          </Link>
          <Link
            to="/orders"
            search={{ view: "sent" }}
            aria-current={isBuyer ? "page" : undefined}
            className={`press inline-flex min-h-11 items-center ${isBuyer ? "underline underline-offset-4" : "text-forest/75"}`}
          >
            {t("orders.sent")}
            {sentInquiries.some(({ id }) => unreadOrders[id]) ? (
              <Bell size={14} className="ml-1.5" aria-label={t("orders.updates")} />
            ) : null}
          </Link>
        </div>
        {isBuyer ? null : (
          <div className="mt-2 flex flex-wrap gap-2">
            {tabs.map((tb) => (
              <button
                key={tb.key}
                onClick={() => setTab(tb.key)}
                aria-pressed={tab === tb.key}
                className={`press min-h-11 rounded-full px-3.5 text-sm font-semibold ${
                  tab === tb.key
                    ? "bg-forest text-ivory"
                    : "border border-forest/20 bg-ivory text-forest"
                }`}
              >
                {t(tb.label)}
                {source.some(({ status, id }) => group(status) === tb.key && unreadOrders[id]) ? (
                  <Bell size={14} className="ml-1.5 inline" aria-label={t("orders.updates")} />
                ) : null}
              </button>
            ))}
          </div>
        )}
      </WorkspaceHeading>

      <div className="workspace-body space-y-3">
        {list.length === 0 ? (
          <Empty
            title={isBuyer ? t("orders.sentEmptyTitle") : t("orders.emptyTitle")}
            body={isBuyer ? t("orders.sentEmptyBody") : t("orders.emptyBody")}
          />
        ) : (
          list.map((i) => {
            const unread = unreadOrders[i.id];
            const lastOffer = i.offers.at(-1);
            const counter =
              lastOffer && i.offers.length > 1 && lastOffer.by === (isBuyer ? "artisan" : "buyer");
            return (
              <article
                key={i.id}
                className={`rounded-2xl border bg-surface/60 p-4 ${unread ? "border-sky-600/60 dark:border-sky-400/55" : "border-forest/16"}`}
              >
                {unread ? (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-950 dark:bg-sky-950 dark:text-sky-100">
                    <span className="inline-flex items-center gap-2">
                      <Bell size={16} aria-hidden="true" />{" "}
                      {unread.map((event) => t(`activity.${event}`)).join(" · ")}
                    </span>
                    <button
                      type="button"
                      onClick={() => markOrderRead(i.id)}
                      className="press min-h-11 underline underline-offset-4"
                    >
                      {t("orders.markRead")}
                    </button>
                  </div>
                ) : null}
                <div className="flex items-start gap-3">
                  {i.productImage || i.buyerAvatar ? (
                    <img
                      src={
                        isBuyer ? i.productImage || i.buyerAvatar : i.buyerAvatar || i.productImage
                      }
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-patina text-forest">
                      <MessageCircle size={21} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold">
                      {isBuyer ? i.productTitle : i.orgName || i.buyer}
                    </p>
                    <p className="truncate text-sm opacity-65">
                      {isBuyer
                        ? i.sellerName || t("market.anArtisan")
                        : [i.productTitle, i.buyerLocation].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-bold opacity-55">{i.date}</span>
                </div>
                {i.kind === "bulk" ? (
                  <div className="mt-3 flex items-center justify-between rounded-2xl bg-forest px-4 py-3 text-ivory">
                    <span className="text-xs font-bold tracking-[0.12em] uppercase opacity-70">
                      {t("orders.bulk")} · {i.quantity} ×{" "}
                      {rupees(i.agreedPrice || i.offerPrice || i.productPrice)}
                    </span>
                    <span className="font-display text-xl font-extrabold">
                      {rupees(
                        (Number(i.quantity) || 0) *
                          (Number(i.agreedPrice || i.offerPrice || i.productPrice) || 0),
                      )}
                    </span>
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-full bg-sand px-3 py-1">
                    {t("orders.qty")} {i.quantity}
                  </span>
                  <span className="rounded-full bg-sand px-3 py-1">{i.contact}</span>
                  {i.deadline ? (
                    <span className="rounded-full bg-sand px-3 py-1">
                      {t("orders.by")} {i.deadline}
                    </span>
                  ) : null}
                  {i.deliverTo ? (
                    <span className="rounded-full bg-sand px-3 py-1">{i.deliverTo}</span>
                  ) : null}
                  {i.productPrice ? (
                    <span className="rounded-full bg-terracotta/10 px-3 py-1 text-terracotta">
                      {rupees(i.productPrice)}
                    </span>
                  ) : null}
                  {i.agreedPrice ? (
                    <span className="rounded-full bg-forest px-3 py-1 text-ivory">
                      {t("orders.agreed")} {rupees(i.agreedPrice)}
                    </span>
                  ) : i.offerPrice ? (
                    <span className="rounded-full bg-saffron px-3 py-1 text-on-saffron">
                      {t("orders.offered")} {rupees(i.offerPrice)}
                    </span>
                  ) : null}
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ${statusStyle[i.status]}`}
                  >
                    {i.status === "completed" ? <Check size={13} aria-hidden="true" /> : null}
                    {t(`orders.${i.status}`)}
                  </span>
                </div>

                {i.message ? (
                  <div className="mt-3">
                    <MessageTranslation text={i.message} />
                  </div>
                ) : null}
                {i.replies?.length ? (
                  <div className="mt-3 space-y-2 rounded-xl border border-violet-300/70 bg-violet-50 p-3 text-sm wrap-anywhere dark:border-violet-800 dark:bg-violet-950/55">
                    <p className="flex items-center gap-2 font-bold">
                      <MessageCircle size={15} aria-hidden="true" /> {t("orders.replies")}
                    </p>
                    {i.replies.map((reply) => (
                      <MessageTranslation key={reply.id} text={reply.text} />
                    ))}
                  </div>
                ) : null}
                {counter ? (
                  <div className="mt-3 space-y-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/55">
                    <p className="flex items-center gap-2 font-bold">
                      <Handshake size={16} aria-hidden="true" /> {t("activity.counter")} ·{" "}
                      {rupees(lastOffer.price)}
                    </p>
                    {lastOffer.note ? <MessageTranslation text={lastOffer.note} /> : null}
                  </div>
                ) : null}
                {i.offerPrice ? (
                  <Link
                    to="/negotiate/$id"
                    params={{ id: i.id }}
                    className="press mt-3 inline-flex items-center gap-2 rounded-xl bg-saffron px-4 py-2 text-sm font-extrabold text-on-saffron"
                  >
                    <Handshake size={17} strokeWidth={1.75} aria-hidden="true" />{" "}
                    {t("orders.coach")}
                  </Link>
                ) : null}

                {isBuyer ? (
                  <Link
                    to="/product/$id"
                    params={{ id: i.productId }}
                    className="mt-3 inline-block text-sm font-bold text-terracotta"
                  >
                    {t("orders.viewProduct")}
                  </Link>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <ReadAloud
                        label={hindi ? "पूछताछ सुनें" : "Read inquiry aloud"}
                        text={voiceSummary(language, {
                          title: [i.orgName || i.buyer, i.productTitle].filter(Boolean).join(". "),
                          quantity: i.quantity,
                          deadline: i.deadline,
                          current: i.offerPrice,
                          notes: [i.message],
                        })}
                      />
                      <button
                        type="button"
                        className={voiceButtonClass}
                        aria-expanded={replyId === i.id}
                        onClick={() => setReplyId(replyId === i.id ? null : i.id)}
                      >
                        <MessageCircle size={16} aria-hidden="true" />{" "}
                        {hindi ? "जवाब दें" : "Reply"}
                      </button>
                    </div>
                    {replyId === i.id ? (
                      <InquiryVoiceReply key={i.id} id={i.id} productTitle={i.productTitle} />
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {i.status !== "contacted" &&
                      i.status !== "accepted" &&
                      i.status !== "completed" ? (
                        <button
                          disabled={Boolean(updatingId)}
                          onClick={() => void updateStatus(i.id, "contacted")}
                          className="press rounded-xl bg-forest px-4 py-2 text-sm font-bold text-ivory"
                        >
                          {t("orders.markContacted")}
                        </button>
                      ) : null}
                      {i.status !== "completed" ? (
                        <button
                          disabled={Boolean(updatingId)}
                          onClick={() => void updateStatus(i.id, "completed")}
                          className="press rounded-xl border-2 border-charcoal/15 px-4 py-2 text-sm font-bold"
                        >
                          {t("orders.complete")}
                        </button>
                      ) : null}
                    </div>
                    <Link
                      to="/product/$id"
                      params={{ id: i.productId }}
                      className="mt-3 inline-block text-sm font-bold text-terracotta"
                    >
                      {t("orders.viewProduct")}
                    </Link>
                  </>
                )}
              </article>
            );
          })
        )}
      </div>

      <BottomNav />
    </main>
  );
}

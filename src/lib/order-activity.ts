import type { Inquiry } from "./shilp-store";

export type OrderEvent = "incoming" | "accepted" | "contacted" | "completed" | "counter" | "reply";
type Checkpoint = {
  status: Inquiry["status"];
  offer: string | undefined;
  reply: string | undefined;
  unread: OrderEvent[];
};
export type OrderActivity = Record<string, Checkpoint>;

export function updateOrderActivity(
  previous: OrderActivity | null,
  inquiries: Inquiry[],
  ownedIds: string[],
) {
  const owned = new Set(ownedIds);
  const events: OrderEvent[] = [];
  const activity = Object.fromEntries(
    inquiries.map((order) => {
      const buyer = !owned.has(order.productId);
      const lastOffer = order.offers.at(-1);
      const otherOffer = [...order.offers]
        .reverse()
        .find(({ by }) => by === (buyer ? "artisan" : "buyer"));
      const offer = otherOffer && (otherOffer.id || String(otherOffer.at));
      const reply = buyer ? order.replies?.at(-1)?.id : undefined;
      const before = previous && Object.hasOwn(previous, order.id) ? previous[order.id] : undefined;
      const changes: OrderEvent[] = [];

      if (previous && !before && !buyer) changes.push("incoming");
      if (before) {
        if (before.offer !== offer && offer) changes.push("counter");
        if (before.reply !== reply && reply) changes.push("reply");
        if (before.status !== order.status) {
          if (buyer && (order.status === "contacted" || order.status === "completed"))
            changes.push(order.status);
          if (order.status === "accepted" && lastOffer?.by === (buyer ? "buyer" : "artisan"))
            changes.push("accepted");
        }
      }

      events.push(...changes);
      return [
        order.id,
        {
          status: order.status,
          offer,
          reply,
          unread: Array.from(new Set([...(before?.unread ?? []), ...changes])),
        },
      ];
    }),
  );
  return { activity, events: Array.from(new Set(events)) };
}

export function loadOrderActivity(key: string): OrderActivity | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as OrderActivity;
  } catch {
    // Account activity still works in memory when local storage is blocked.
  }
  return null;
}

export function saveOrderActivity(key: string, activity: OrderActivity) {
  try {
    localStorage.setItem(key, JSON.stringify(activity));
  } catch {
    // Keep the in-memory update.
  }
}

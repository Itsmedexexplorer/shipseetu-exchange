import { supabase } from "@/integrations/supabase/client";
import type { Inquiry, InquiryReply, Offer, Product } from "@/lib/shilp-store";

/** Keep photos small enough to travel between phones quickly. */
export function shrinkDataUrl(src: string, max = 1100): Promise<string> {
  if (!src.startsWith("data:image")) return Promise.resolve(src);
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(src);
    img.onload = () => {
      try {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        if (scale === 1 && src.length < 400_000) return resolve(src);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(src);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      } catch {
        resolve(src);
      }
    };
    img.src = src;
  });
}

type Row = Record<string, unknown>;

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);

export function rowToProduct(r: Row): Product {
  return {
    id: str(r["id"]),
    title: str(r["title"], "Untitled craft"),
    description: str(r["description"]),
    image: str(r["image"]),
    price: str(r["price"], "0"),
    stockCount: typeof r["stock_count"] === "number" ? r["stock_count"] : null,
    status: (str(r["status"], "published") as Product["status"]) ?? "published",
    category: str(r["category"]),
    material: str(r["material"]),
    craft: str(r["craft"]),
    keywords: Array.isArray(r["keywords"]) ? (r["keywords"] as string[]) : [],
    createdAt: Number(r["created_at_ms"]) || 0,
    seller: (r["seller"] ?? {}) as Product["seller"],
  };
}

export function rowToInquiry(r: Row): Inquiry {
  return {
    id: str(r["id"]),
    buyer: str(r["buyer"]),
    buyerAvatar: str(r["buyer_avatar"]),
    buyerLocation: str(r["buyer_location"]),
    contact: str(r["contact"]),
    productId: str(r["product_id"]),
    productTitle: str(r["product_title"], "Product"),
    productImage: str(r["product_image"]),
    productPrice: str(r["product_price"], "0"),
    sellerName: str(r["seller_name"]),
    quantity: str(r["quantity"]),
    message: str(r["message"]),
    date: str(r["date"]),
    status: (str(r["status"], "new") as Inquiry["status"]) ?? "new",
    offerPrice: str(r["offer_price"]),
    agreedPrice: str(r["agreed_price"]),
    offers: Array.isArray(r["offers"]) ? (r["offers"] as Inquiry["offers"]) : [],
    replies: Array.isArray(r["replies"]) ? (r["replies"] as InquiryReply[]) : [],
    kind: (str(r["kind"], "single") as Inquiry["kind"]) ?? "single",
    orgName: str(r["org_name"]),
    deadline: str(r["deadline"]),
    deliverTo: str(r["deliver_to"]),
  };
}

function inquiryToRow(i: Inquiry) {
  return {
    id: i.id,
    buyer: i.buyer,
    buyer_avatar: i.buyerAvatar,
    buyer_location: i.buyerLocation,
    contact: i.contact,
    product_id: i.productId,
    product_title: i.productTitle,
    product_image: i.productImage,
    product_price: i.productPrice,
    seller_name: i.sellerName,
    quantity: i.quantity,
    message: i.message,
    date: i.date,
    offer_price: i.offerPrice,
    kind: i.kind,
    org_name: i.orgName,
    deadline: i.deadline,
    deliver_to: i.deliverTo,
  };
}

const anyDb = supabase as unknown as {
  from: (t: string) => any;
  rpc: (fn: string, args: Record<string, unknown>) => any;
  channel: (n: string) => any;
  removeChannel: (c: unknown) => void;
};

export async function fetchMarket(includeInquiries: boolean) {
  const query = supabase.from("products").select("*").order("created_at", { ascending: false });
  const [products, inquiries, owned] = await Promise.allSettled([
    includeInquiries ? query : query.in("status", ["published", "soldout"]),
    includeInquiries
      ? supabase.from("inquiries").select("*").order("created_at", { ascending: false })
      : null,
    includeInquiries ? anyDb.rpc("owned_product_ids", {}) : null,
  ]);
  const updates: { products?: Product[]; inquiries?: Inquiry[]; ownedProductIds?: string[] } = {};
  if (products.status === "fulfilled" && products.value.data) {
    updates.products = products.value.data.map(rowToProduct);
  }
  if (inquiries.status === "fulfilled" && inquiries.value?.data) {
    updates.inquiries = inquiries.value.data.map(rowToInquiry);
  }
  if (owned.status === "fulfilled" && Array.isArray(owned.value?.data)) {
    updates.ownedProductIds = owned.value.data.filter(
      (id: unknown): id is string => typeof id === "string",
    );
  }
  return updates;
}

function checkMarketWrite(error: { code: string; message: string } | null, fallback: string) {
  if (!error) return;
  if (error.code === "PT429") {
    throw new Error(
      error.message === "You’ve created five products today. Try again after midnight IST."
        ? error.message
        : "Too many updates. Wait a minute and try again.",
    );
  }
  if (
    error.code === "23514" &&
    error.message === "Add a title, description, and a valid price to publish."
  ) {
    throw new Error(error.message);
  }
  throw new Error(fallback);
}

export async function saveProduct(product: Product) {
  const avatar = await shrinkDataUrl(product.seller?.avatar ?? "", 256);
  const { error } = await supabase.rpc("save_product", {
    p: {
      id: product.id,
      title: product.title,
      description: product.description,
      image: product.image,
      price: product.price,
      stock_count: product.stockCount ?? null,
      status: product.status,
      category: product.category,
      material: product.material,
      craft: product.craft,
      keywords: product.keywords,
      seller: { ...product.seller, avatar },
      created_at_ms: product.createdAt,
    },
  });
  checkMarketWrite(error, "Couldn’t publish this listing.");
}

export async function saveInquiry(inquiry: Inquiry) {
  const row = inquiryToRow(inquiry);
  row.buyer_avatar = await shrinkDataUrl(row.buyer_avatar, 256);
  row.product_image = await shrinkDataUrl(row.product_image);
  const { error } = await supabase.rpc("save_inquiry", { i: row });
  checkMarketWrite(error, "Couldn’t send this inquiry. Try again.");
}

export async function saveInquiryStatus(id: string, status: "contacted" | "completed") {
  const { error } = await supabase.rpc("patch_inquiry", { iid: id, p: { status } });
  checkMarketWrite(error, "Couldn’t update this inquiry. Try again.");
}

/** Flip a listing between available and out of stock. */
export async function patchProductStatus(id: string, status: Product["status"]) {
  const { error } = await supabase.rpc("set_product_status", { pid: id, s: status });
  checkMarketWrite(error, "Couldn’t save stock. Try again.");
}

export async function saveProductStock(
  product: Product,
  status: "published" | "soldout",
  count: number | null,
) {
  const { error } = await supabase.rpc("set_product_stock", {
    pid: product.id,
    expected_status: product.status,
    expected_count: product.stockCount ?? null,
    next_status: status,
    next_count: count,
  });
  if (error?.code === "PGRST202") {
    throw new Error("Stock updates are unavailable until the inventory database migration is applied.");
  }
  if (error?.message === "stock changed") {
    throw new Error("Stock changed. Reopen this listing’s stock controls and try again.");
  }
  checkMarketWrite(error, "Couldn’t save stock. Refresh the listing and try again.");
}

export async function saveInquiryReply(id: string, requestId: string, text: string) {
  const { data, error } = await supabase.rpc("reply_to_inquiry", {
    iid: id,
    request_id: requestId,
    message: text,
  });
  checkMarketWrite(error, "Couldn’t send this reply. Try again.");
  if (!data) throw new Error("Couldn’t send this reply. Try again.");
  return data as InquiryReply;
}

export async function sendExchangeOffer(
  id: string,
  offer: Omit<Offer, "at" | "id"> & { id: string },
  expectedCount: number,
) {
  const { data, error } = await supabase.rpc("send_exchange_offer", {
    iid: id,
    request_id: offer.id,
    side: offer.by,
    amount: offer.price,
    message: offer.note,
    expected_count: expectedCount,
  });
  const failure = "Couldn’t send this offer. Check the latest offer and try again.";
  checkMarketWrite(error, failure);
  if (!data) throw new Error(failure);
  return data as Offer;
}

export async function acceptExchangeOffer(
  id: string,
  side: Offer["by"],
  expectedCount: number,
  expectedPrice: string,
) {
  const { data, error } = await supabase.rpc("accept_exchange_offer", {
    iid: id,
    side,
    expected_count: expectedCount,
    expected_price: expectedPrice,
  });
  const failure = "Couldn’t accept this offer. Check the latest offer and try again.";
  checkMarketWrite(error, failure);
  if (!data) throw new Error(failure);
  return data;
}

/** Remove a listing everywhere. */
export async function deleteProductRemote(id: string) {
  const { error } = await anyDb.rpc("delete_product", { pid: id });
  checkMarketWrite(error, "Couldn’t remove this listing.");
}

/** Call `onChange` whenever any phone adds or edits a listing or inquiry. */
export function subscribeMarket(onChange: () => void, includeInquiries: boolean) {
  const channel = supabase
    .channel(includeInquiries ? "shilpsetu-private" : "shilpsetu-public")
    .on("postgres_changes", { event: "*", schema: "public", table: "products" }, onChange);
  if (includeInquiries) {
    channel.on("postgres_changes", { event: "*", schema: "public", table: "inquiries" }, onChange);
  }
  channel.subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

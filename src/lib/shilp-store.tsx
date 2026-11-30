import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { readPublicConfig } from "@/integrations/supabase/public-config";
import { guestWorkspaceSample } from "@/lib/guest-sample";
import { useDraftSync } from "@/lib/use-draft-sync";
import { guestPreviewEnabled, readGuestPreview } from "@/lib/guest-preview.functions";
import { listingPhotoUrl } from "@/lib/listing-photos";
import { hasListingDetails, isListingPrice } from "@/lib/validate";
import {
  loadOrderActivity,
  saveOrderActivity,
  updateOrderActivity,
  type OrderActivity,
  type OrderEvent,
} from "@/lib/order-activity";
import {
  acceptExchangeOffer,
  deleteProductRemote,
  fetchMarket,
  patchProductStatus,
  saveInquiry,
  saveInquiryReply,
  saveInquiryStatus,
  saveProduct,
  saveProductStock,
  sendExchangeOffer,
  subscribeMarket,
} from "@/lib/market-sync";
import { toAmount } from "@/lib/validate";

export type LangCode = "hi" | "en" | "kn" | "ta" | "te" | "mr";
export type Role = "artisan" | "buyer" | "org";

export type Costs = {
  material: string;
  labour: string;
  other: string;
  days: string;
};

export type Draft = {
  origin?: string;
  spokenLanguage?: LangCode | undefined;
  stockCount?: number | null;
  listingId: string | null;
  photoId: string | null;
  pendingPhotoId?: string | null;
  photo: string | null;
  originalPhoto: string | null;
  enhanced: boolean;
  transcript: string;
  reviewNote: string;
  title: string;
  description: string;
  keywords: string[];
  category: string;
  material: string;
  craft: string;
  costs: Costs;
  price: string;
};

export type Profile = {
  story?: string;
  productOrigin?: string;
  name: string;
  age: string;
  location: string;
  craft: string;
  /** Data-URL profile photo chosen by the person. */
  avatar: string;
};

export type Product = {
  stockCount?: number | null;
  id: string;
  title: string;
  description: string;
  image: string;
  price: string;
  status: "published" | "draft" | "soldout";
  category: string;
  material: string;
  craft: string;
  keywords: string[];
  createdAt: number;
  /** Snapshot of the artisan who listed it, so buyers can see the maker. */
  seller: Profile;
};

export type Offer = {
  id?: string;
  by: "buyer" | "artisan";
  price: string;
  note: string;
  at: number;
};

export type InquiryReply = { id: string; text: string; at: number };

export type Inquiry = {
  id: string;
  buyer: string;
  buyerAvatar: string;
  buyerLocation: string;
  contact: string;
  productId: string;
  productTitle: string;
  productImage: string;
  productPrice: string;
  sellerName: string;
  quantity: string;
  message: string;
  date: string;
  status: "new" | "negotiating" | "contacted" | "completed" | "accepted";
  /** Latest offer on the table, per piece. */
  offerPrice: string;
  /** Final price both sides settled on. */
  agreedPrice: string;
  offers: Offer[];
  replies?: InquiryReply[];
  /** A single buyer request, or an organisation's bulk order. */
  kind: "single" | "bulk";
  /** Organisation placing the bulk order. */
  orgName: string;
  /** When the organisation needs delivery. */
  deadline: string;
  /** Where the order must be delivered. */
  deliverTo: string;
};

export const emptyDraft: Draft = {
  listingId: null,
  photoId: null,
  pendingPhotoId: null,
  photo: null,
  originalPhoto: null,
  enhanced: false,
  transcript: "",
  reviewNote: "",
  title: "",
  description: "",
  keywords: [],
  category: "",
  material: "",
  craft: "",
  costs: { material: "", labour: "", other: "", days: "" },
  price: "",
  stockCount: null,
};

export const emptyProfile: Profile = {
  name: "",
  age: "",
  location: "",
  craft: "",
  avatar: "",
};

type Session = {
  language: LangCode | null;
  role: Role;
  profile: Profile;
  draft: Draft;
  activeProfileId: string;
  otherProfiles: SavedProfile[];
};

export type SavedProfile = { id: string; role: Role; profile: Profile; draft: Draft };

function activeProfile({ activeProfileId, role, profile, draft }: Session): SavedProfile {
  return { id: activeProfileId, role, profile, draft };
}

type Market = {
  products: Product[];
  inquiries: Inquiry[];
  ownedProductIds?: string[];
};

const initialSession: Session = {
  language: null,
  role: "artisan",
  profile: emptyProfile,
  draft: emptyDraft,
  activeProfileId: "primary",
  otherProfiles: [],
};

const initialMarket: Market = { products: [], inquiries: [] };

type Ctx = Omit<Session, "otherProfiles"> &
  Market & {
    ready: boolean;
    signedIn: boolean;
    guestPreview: boolean;
    artisanName: string;
    /** Products listed by the person signed in right now. */
    myProducts: Product[];
    /** Published listings from every artisan on this device. */
    marketProducts: Product[];
    marketStatus: "loading" | "ready" | "unavailable";
    retryMarket: () => void;
    /** Inquiries an artisan received. */
    receivedInquiries: Inquiry[];
    /** Inquiries the signed-in buyer has sent. */
    sentInquiries: Inquiry[];
    unreadOrders: Record<string, OrderEvent[]>;
    latestOrderEvents: OrderEvent[];
    markOrderRead: (id: string) => void;
    set: (patch: Pick<Session, "language">) => void;
    setProfile: (patch: Partial<Profile>) => void;
    patchDraft: (patch: Partial<Draft>) => void;
    resetDraft: () => void;
    loadGuestWorkspace: () => void;
    draftSync: ReturnType<typeof useDraftSync>;
    publishDraft: (status?: Product["status"]) => Promise<Product>;
    /** Mark a listing available again or out of stock. */
    setProductStatus: (id: string, status: Product["status"]) => Promise<void>;
    setProductStock: (
      product: Product,
      status: "published" | "soldout",
      count: number | null,
    ) => Promise<void>;
    /** Remove a listing for good. */
    deleteProduct: (id: string) => Promise<void>;
    addInquiry: (
      i: Pick<
        Inquiry,
        "buyer" | "buyerAvatar" | "buyerLocation" | "contact" | "productId" | "quantity" | "message"
      > & {
        offerPrice?: string;
        kind?: Inquiry["kind"];
        orgName?: string;
        deadline?: string;
        deliverTo?: string;
      },
    ) => Promise<string>;

    setInquiryStatus: (id: string, status: "contacted" | "completed") => Promise<void>;
    replyToInquiry: (id: string, requestId: string, text: string) => Promise<void>;
    /** Put a new price on the table from either side. */
    addOffer: (
      id: string,
      offer: Omit<Offer, "at" | "id"> & { id: string },
      expectedCount: number,
    ) => Promise<void>;
    /** Both sides settle on a final price. */
    acceptOffer: (
      id: string,
      side: Offer["by"],
      expectedCount: number,
      expectedPrice: string,
    ) => Promise<void>;
    signOut: () => void;
    profiles: SavedProfile[];
    selectProfile: (id: string) => void;
    addProfile: (role: Role, profile: Profile) => void;
  };

const StoreContext = createContext<Ctx | null>(null);
const projectScope = readPublicConfig().supabaseUrl || "local";
const SESSION_KEY = `exchange.session.v1:${projectScope}`;
const MARKET_KEY = `exchange.market.v1:${projectScope}`;
const orderActivityKey = (account: string) => `${MARKET_KEY}:order-activity:${account}`;

function previewKey(key: string) {
  return `${key}.guest`;
}

function storeOnDevice(guest: boolean, key: string, data: unknown) {
  const storage = guest ? sessionStorage : localStorage;
  storage.setItem(guest ? previewKey(key) : key, JSON.stringify(data));
}

export function ShilpProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(initialSession);
  const [market, setMarket] = useState<Market>(initialMarket);
  const [guest, setGuest] = useState<boolean | null>(guestPreviewEnabled ? null : false);
  const [auth, setAuth] = useState<{ id: string | null; restoreLegacy: boolean }>();
  const currentAccount = useRef<string | null>(null);
  const activityRef = useRef<OrderActivity | null>(null);
  const [orderActivity, setOrderActivity] = useState<OrderActivity | null>(null);
  const [latestOrderEvents, setLatestOrderEvents] = useState<OrderEvent[]>([]);
  const [loadedSessionKey, setLoadedSessionKey] = useState<string | null>(null);
  const accountId = auth?.id;
  const signedIn = guest === false && Boolean(accountId);
  const sessionKey =
    guest === null || (!guest && !auth)
      ? null
      : guest
        ? previewKey(SESSION_KEY)
        : auth?.id
          ? `${SESSION_KEY}:${auth.id}`
          : SESSION_KEY;
  const ready = sessionKey !== null && loadedSessionKey === sessionKey;
  const draftSync = useDraftSync(
    ready && signedIn ? (accountId ?? null) : null,
    session.activeProfileId,
    session.draft,
    (patch) => {
      setSession((current) => ({ ...current, draft: { ...current.draft, ...patch } }));
    },
  );
  const [marketStatus, setMarketStatus] = useState<Ctx["marketStatus"]>("loading");
  const refreshMarket = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!guestPreviewEnabled) return;
    let active = true;
    void readGuestPreview()
      .then((preview) => {
        if (active) setGuest(preview);
      })
      .catch(() => {
        if (active) setGuest(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!sessionKey) return;
    try {
      const storage = guest ? sessionStorage : localStorage;
      const preferences = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "{}") as Partial<Session>;
      const cached = storage.getItem(sessionKey);
      const saved = cached
        ? (JSON.parse(cached) as Partial<Session>)
        : auth?.restoreLegacy && auth.id && !guest
          ? preferences
          : {};
      const role =
        saved.role === "buyer" || saved.role === "org" ? saved.role : initialSession.role;
      setSession({
        language: saved.language ?? preferences.language ?? null,
        role: sessionKey === SESSION_KEY ? initialSession.role : role,
        profile: sessionKey === SESSION_KEY ? emptyProfile : { ...emptyProfile, ...saved.profile },
        draft: sessionKey === SESSION_KEY ? emptyDraft : { ...emptyDraft, ...saved.draft },
        activeProfileId:
          sessionKey === SESSION_KEY
            ? initialSession.activeProfileId
            : (saved.activeProfileId ?? initialSession.activeProfileId),
        otherProfiles:
          sessionKey !== SESSION_KEY && Array.isArray(saved.otherProfiles)
            ? saved.otherProfiles
            : [],
      });
      if (!guest && auth?.id) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ language: preferences.language }));
      }
    } catch {
      setSession(initialSession);
    }
    setLoadedSessionKey(sessionKey);
  }, [auth, guest, sessionKey]);

  useEffect(() => {
    if (guest === null) return;
    try {
      const storage = guest ? sessionStorage : localStorage;
      const marketKey = guest ? previewKey(MARKET_KEY) : MARKET_KEY;
      const cachedMarket = storage.getItem(marketKey);
      if (cachedMarket) {
        const cached = JSON.parse(cachedMarket) as Partial<Market>;
        if (Array.isArray(cached.products)) {
          setMarket(
            guest
              ? {
                  products: cached.products,
                  inquiries: cached.inquiries ?? [],
                  ownedProductIds: cached.ownedProductIds ?? [],
                }
              : {
                  products: cached.products.filter((product) => product.status !== "draft"),
                  inquiries: [],
                },
          );
        }
      }
    } catch {
      /* Ignore unavailable or corrupted browser storage. */
    }
  }, [guest]);

  useEffect(() => {
    if (guest === null) return;
    if (!isSupabaseConfigured()) {
      setAuth((current) => current ?? { id: null, restoreLegacy: false });
      setMarketStatus("unavailable");
      return;
    }
    let alive = true;
    let userId: string | null | undefined = guest ? null : undefined;
    let request = 0;
    let unsubscribeMarket: (() => void) | undefined;
    const pull = async () => {
      const currentRequest = ++request;
      const updates = await fetchMarket(!guest && Boolean(userId));
      if (!alive || request !== currentRequest) return;
      if (userId && updates.inquiries && updates.ownedProductIds) {
        const key = orderActivityKey(userId);
        // A different tab may have acknowledged an order while the fetch was in flight.
        const previous = loadOrderActivity(key) ?? activityRef.current;
        const { activity, events } = updateOrderActivity(
          previous,
          updates.inquiries,
          updates.ownedProductIds,
        );
        activityRef.current = activity;
        if (JSON.stringify(previous) !== JSON.stringify(activity)) saveOrderActivity(key, activity);
        setOrderActivity(activity);
        if (events.length) setLatestOrderEvents(events);
      }
      setMarket((previous) => {
        if (!guest || updates.products === undefined) return { ...previous, ...updates };
        const previewIds = new Set(previous.ownedProductIds);
        return {
          ...previous,
          products: [
            ...previous.products.filter((product) => previewIds.has(product.id)),
            ...updates.products.filter((product) => !previewIds.has(product.id)),
          ],
        };
      });
      setMarketStatus(updates.products === undefined ? "unavailable" : "ready");
    };
    const connect = () => {
      unsubscribeMarket?.();
      unsubscribeMarket = subscribeMarket(() => void pull(), !guest && Boolean(userId));
      void pull();
    };
    const authSubscription = guest
      ? null
      : supabase.auth.onAuthStateChange((event, session) => {
          const nextUserId = session?.user && !session.user.is_anonymous ? session.user.id : null;
          if (nextUserId === userId) {
            if (event === "SIGNED_IN")
              queueMicrotask(() => {
                if (alive) void pull();
              });
            return;
          }
          userId = nextUserId;
          currentAccount.current = nextUserId;
          const activity = nextUserId ? loadOrderActivity(orderActivityKey(nextUserId)) : null;
          activityRef.current = activity;
          setOrderActivity(activity);
          setLatestOrderEvents([]);
          setAuth({ id: nextUserId, restoreLegacy: event === "INITIAL_SESSION" });
          ++request;
          setMarket((previous) => ({
            products: previous.products.filter((product) => product.status !== "draft"),
            inquiries: [],
          }));
          queueMicrotask(() => {
            if (alive && userId === nextUserId) connect();
          });
        }).data.subscription;
    if (guest) connect();

    const onFocus = () => {
      if (userId !== undefined) void pull();
    };
    const refreshOrders = () => {
      if (userId && document.visibilityState === "visible") void pull();
    };
    const syncOrderActivity = (event: StorageEvent) => {
      if (!userId || event.storageArea !== localStorage || event.key !== orderActivityKey(userId))
        return;
      const activity = loadOrderActivity(event.key);
      activityRef.current = activity;
      setOrderActivity(activity);
    };
    refreshMarket.current = () => {
      if (userId === undefined) return;
      setMarketStatus("loading");
      void pull();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", syncOrderActivity);
    document.addEventListener("visibilitychange", refreshOrders);
    const interval = window.setInterval(refreshOrders, 45_000);
    return () => {
      alive = false;
      refreshMarket.current = null;
      authSubscription?.unsubscribe();
      unsubscribeMarket?.();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", syncOrderActivity);
      document.removeEventListener("visibilitychange", refreshOrders);
      window.clearInterval(interval);
    };
  }, [guest]);

  useEffect(() => {
    if (!ready || !sessionKey) return;
    try {
      const preferences = { language: session.language };
      if (guest) sessionStorage.setItem(sessionKey, JSON.stringify(session));
      else {
        if (signedIn) localStorage.setItem(sessionKey, JSON.stringify(session));
        localStorage.setItem(SESSION_KEY, JSON.stringify(preferences));
      }
    } catch {
      /* Storage unavailable. */
    }
  }, [session, ready, guest, sessionKey, signedIn]);

  useEffect(() => {
    if (!ready || guest === null) return;
    try {
      storeOnDevice(
        guest,
        MARKET_KEY,
        guest
          ? {
              products: market.products.filter((product) =>
                market.ownedProductIds?.includes(product.id),
              ),
              inquiries: market.inquiries,
              ownedProductIds: market.ownedProductIds,
            }
          : { products: market.products.filter((product) => product.status !== "draft") },
      );
    } catch {
      /* Storage unavailable. */
    }
  }, [market, ready, guest]);

  useEffect(() => {
    document.documentElement.lang = session.language ?? "en";
  }, [session.language]);

  const value = useMemo<Ctx>(() => {
    const owned = new Set(market.ownedProductIds);
    const myProducts = market.products.filter(
      (product) => (guest || signedIn) && owned.has(product.id),
    );
    const visibleInquiries = guest || (signedIn && market.ownedProductIds) ? market.inquiries : [];
    const writeToMarket = async <T,>(write: () => Promise<T>) => {
      if (!accountId || currentAccount.current !== accountId) {
        throw new Error("Sign in to save this change.");
      }
      const result = await write();
      if (currentAccount.current !== accountId)
        throw new Error("Your session changed. Reload the page to continue.");
      return result;
    };
    const saveMarket = async (write: () => Promise<void>) => {
      if (!guest) await writeToMarket(write);
    };

    return {
      ...(ready ? session : initialSession),
      ...market,
      ready,
      draftSync,
      signedIn: signedIn || guest === true,
      profiles: ready ? [activeProfile(session), ...session.otherProfiles] : [],
      guestPreview: guest === true,
      marketStatus,
      retryMarket: () => refreshMarket.current?.(),
      artisanName: (ready && session.profile.name) || "Friend",
      myProducts,
      marketProducts: market.products.filter(
        (p) => p.status === "published" || p.status === "soldout",
      ),
      receivedInquiries: visibleInquiries.filter((i) => owned.has(i.productId)),
      sentInquiries: visibleInquiries.filter((i) => !owned.has(i.productId)),
      unreadOrders: Object.fromEntries(
        visibleInquiries.flatMap(({ id }) => {
          const events = orderActivity?.[id]?.unread;
          return events?.length ? [[id, events]] : [];
        }),
      ),
      latestOrderEvents,
      markOrderRead: (id) => {
        if (!accountId || accountId !== currentAccount.current) return;
        const key = orderActivityKey(accountId);
        const displayed = activityRef.current?.[id];
        const activity = loadOrderActivity(key) ?? activityRef.current;
        const latest = activity?.[id];
        if (!latest?.unread.length || JSON.stringify(latest) !== JSON.stringify(displayed)) {
          activityRef.current = activity;
          setOrderActivity(activity);
          return;
        }
        const next = { ...activity, [id]: { ...latest, unread: [] } };
        activityRef.current = next;
        saveOrderActivity(key, next);
        setOrderActivity(next);
      },
      set: (patch) => setSession((s) => ({ ...s, ...patch })),
      setProfile: (patch) => setSession((s) => ({ ...s, profile: { ...s.profile, ...patch } })),
      patchDraft: (patch) => setSession((s) => ({ ...s, draft: { ...s.draft, ...patch } })),
      resetDraft: () => setSession((s) => ({ ...s, draft: emptyDraft })),
      loadGuestWorkspace: () => {
        if (!guest || !ready) return;
        const { listing, inquiry } = guestWorkspaceSample(session.profile);
        setMarket((current) => ({
          ...current,
          products: current.products.some((item) => item.id === listing.id)
            ? current.products
            : [listing, ...current.products],
          inquiries: current.inquiries.some((item) => item.id === inquiry.id)
            ? current.inquiries
            : [inquiry, ...current.inquiries],
          ownedProductIds: [...new Set([...(current.ownedProductIds ?? []), listing.id])],
        }));
      },
      publishDraft: async (status = "published") => {
        const d = session.draft;
        if (
          status !== "draft" &&
          (!hasListingDetails(d.title, d.description) || !isListingPrice(d.price))
        ) {
          throw new Error("Add a title, description, and a valid price to publish.");
        }
        const id =
          d.listingId ?? (guest ? `preview-${crypto.randomUUID()}` : `p-${crypto.randomUUID()}`);
        if (!d.listingId) {
          setSession((s) => ({ ...s, draft: { ...s.draft, listingId: id } }));
        }
        if (!guest && d.photo && !d.photoId) {
          throw new Error("Re-upload your draft photo to attach it to this listing.");
        }
        const product: Product = {
          id,
          title: d.title.trim(),
          description: d.description.trim(),
          image: guest
            ? (d.photo ?? "")
            : d.photoId
              ? listingPhotoUrl(d.photoId, d.enhanced ? "studio" : "original")
              : "",
          price: d.price.trim() || "0",
          stockCount: d.stockCount ?? null,
          status: status === "published" && d.stockCount === 0 ? "soldout" : status,
          category: d.category,
          material: d.material,
          craft: d.craft,
          keywords: d.keywords,
          createdAt: Date.now(),
          seller: { ...session.profile, productOrigin: d.origin?.trim() ?? "" },
        };
        await saveMarket(() => saveProduct(product));
        setMarket((m) => ({
          ...m,
          products: [product, ...m.products.filter((item) => item.id !== product.id)],
          ...(guest || m.ownedProductIds
            ? { ownedProductIds: [...new Set([...(m.ownedProductIds ?? []), product.id])] }
            : {}),
        }));
        return product;
      },
      addInquiry: async (i) => {
        const id = `i-${crypto.randomUUID()}`;
        const product = market.products.find((p) => p.id === i.productId);
        const amount = toAmount(i.offerPrice ?? "");
        const offerPrice = amount ? String(amount) : "";
        const inquiry: Inquiry = {
          ...i,
          sellerName: product?.seller?.name ?? "",
          productTitle: product?.title ?? "Product",
          productImage: product?.image ?? "",
          productPrice: product?.price ?? "0",
          id,
          date: new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
          }),
          status: offerPrice ? "negotiating" : "new",
          offerPrice,
          agreedPrice: "",
          replies: [],
          kind: i.kind ?? "single",
          orgName: i.orgName ?? "",
          deadline: i.deadline ?? "",
          deliverTo: i.deliverTo ?? "",
          offers: offerPrice
            ? [
                {
                  by: "buyer" as const,
                  price: offerPrice,
                  note: i.message.slice(0, 400),
                  at: Date.now(),
                },
              ]
            : [],
        };
        await saveMarket(() => saveInquiry(inquiry));
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.some((entry) => entry.id === id)
            ? m.inquiries
            : [inquiry, ...m.inquiries],
        }));
        return id;
      },
      signOut: () => {
        try {
          if (guest) {
            for (const key of [SESSION_KEY, MARKET_KEY]) sessionStorage.removeItem(previewKey(key));
            setLoadedSessionKey(null);
          }
        } catch {
          /* storage unavailable */
        }
        if (guest) setSession((s) => ({ ...initialSession, language: s.language }));
      },
      selectProfile: (id) => {
        if (!ready || (!guest && !signedIn)) return;
        setSession((current) => {
          const target = current.otherProfiles.find((entry) => entry.id === id);
          if (!target) return current;
          const { id: activeProfileId, role, profile, draft } = target;
          return {
            ...current,
            activeProfileId,
            role,
            profile,
            draft,
            otherProfiles: [
              activeProfile(current),
              ...current.otherProfiles.filter((entry) => entry.id !== id),
            ],
          };
        });
      },
      addProfile: (role, profile) => {
        if (!ready || (!guest && !signedIn)) return;
        const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
        setSession((current) => ({
          ...current,
          activeProfileId: id,
          role,
          profile,
          draft: emptyDraft,
          otherProfiles: [activeProfile(current), ...current.otherProfiles],
        }));
      },
      setProductStatus: async (id, status) => {
        await saveMarket(() => patchProductStatus(id, status));
        setMarket((m) => ({
          ...m,
          products: m.products.map((p) =>
            p.id === id
              ? {
                  ...p,
                  status,
                  stockCount:
                    status === "soldout" && p.stockCount != null
                      ? 0
                      : status === "published" && p.stockCount === 0
                        ? null
                        : (p.stockCount ?? null),
                }
              : p,
          ),
        }));
      },
      setProductStock: async (product, status, count) => {
        const current = myProducts.find((item) => item.id === product.id);
        if (
          !current ||
          current.status !== product.status ||
          (current.stockCount ?? null) !== (product.stockCount ?? null)
        ) {
          throw new Error("Stock changed. Reopen this listing’s stock controls and try again.");
        }
        await saveMarket(() => saveProductStock(product, status, count));
        setMarket((m) => ({
          ...m,
          products: m.products.map((p) =>
            p.id === product.id &&
            p.status === product.status &&
            (p.stockCount ?? null) === (product.stockCount ?? null)
              ? { ...p, status, stockCount: count }
              : p,
          ),
        }));
      },
      deleteProduct: async (id) => {
        await saveMarket(() => deleteProductRemote(id));
        setMarket((m) => ({
          ...m,
          products: m.products.filter((p) => p.id !== id),
        }));
      },
      setInquiryStatus: async (id, status) => {
        await saveMarket(() => saveInquiryStatus(id, status));
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) => (x.id === id ? { ...x, status } : x)),
        }));
      },
      replyToInquiry: async (id, requestId, text) => {
        const reply = guest
          ? { id: requestId, text, at: Date.now() }
          : await writeToMarket(() => saveInquiryReply(id, requestId, text));
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((item) =>
            item.id === id && !item.replies?.some((entry) => entry.id === reply.id)
              ? { ...item, replies: [...(item.replies ?? []), reply].sort((a, b) => a.at - b.at) }
              : item,
          ),
        }));
      },
      addOffer: async (id, offer, expectedCount) => {
        const current = market.inquiries.find((x) => x.id === id);
        if (!current || (!guest && !signedIn)) throw new Error("This inquiry is unavailable.");
        if (
          guest &&
          ((current.offers ?? []).length !== expectedCount ||
            current.offers?.at(-1)?.by === offer.by)
        )
          throw new Error("The offer changed. Review the latest price.");
        const saved = guest
          ? { ...offer, at: Date.now() }
          : await writeToMarket(() => sendExchangeOffer(id, offer, expectedCount));
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) => {
            if (x.id !== id || x.offers?.some((entry) => entry.id === saved.id)) return x;
            const offers = [...(x.offers ?? []), saved].sort((a, b) => a.at - b.at);
            if (x.status === "accepted" || x.status === "completed") return { ...x, offers };
            return {
              ...x,
              offerPrice: offers.at(-1)?.price ?? offer.price,
              status: "negotiating",
              offers,
            };
          }),
        }));
      },
      acceptOffer: async (id, side, expectedCount, expectedPrice) => {
        let price = expectedPrice;
        if (guest) {
          const inquiry = market.inquiries.find((item) => item.id === id);
          const history = inquiry?.offers ?? [];
          const latest = history.at(-1);
          if (
            !inquiry ||
            inquiry.status === "completed" ||
            !latest ||
            latest.by === side ||
            history.length !== expectedCount ||
            latest.price !== expectedPrice
          ) {
            throw new Error("The offer changed. Review the latest price.");
          }
        } else {
          price = await writeToMarket(() =>
            acceptExchangeOffer(id, side, expectedCount, expectedPrice),
          );
        }
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) =>
            x.id === id && x.status !== "completed"
              ? { ...x, agreedPrice: price, offerPrice: price, status: "accepted" }
              : x,
          ),
        }));
      },
    };
  }, [
    session,
    market,
    ready,
    signedIn,
    marketStatus,
    guest,
    accountId,
    draftSync,
    orderActivity,
    latestOrderEvents,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useShilpLanguage() {
  return useContext(StoreContext)?.language;
}

export function useShilp() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useShilp must be used inside ShilpProvider");
  return ctx;
}

export const LANGUAGES: { code: LangCode; native: string; label: string }[] = [
  { code: "hi", native: "हिंदी", label: "Hindi" },
  { code: "en", native: "English", label: "English" },
  { code: "kn", native: "ಕನ್ನಡ", label: "Kannada" },
  { code: "ta", native: "தமிழ்", label: "Tamil" },
  { code: "te", native: "తెలుగు", label: "Telugu" },
  { code: "mr", native: "मराठी", label: "Marathi" },
];

export function rupees(v: string | number) {
  const n = Number(v) || 0;
  return `₹${n.toLocaleString("en-IN")}`;
}

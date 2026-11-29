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
import { guestPreviewEnabled, readGuestPreview } from "@/lib/guest-preview.functions";
import { listingPhotoUrl } from "@/lib/listing-photos";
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
  stockCount?: number | null;
  listingId: string | null;
  photoId: string | null;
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

/** A saved identity on this device. One person can switch between them. */
export type Account = {
  id: string;
  role: Role;
  profile: Profile;
  demo: boolean;
  createdAt: number;
};

type Session = {
  language: LangCode | null;
  role: Role | null;
  profile: Profile;
  draft: Draft;
  accountId: string | null;
};

export const DEMO_ACCOUNTS: Omit<Account, "createdAt">[] = [
  {
    id: "demo-artisan",
    role: "artisan",
    demo: true,
    profile: {
      name: "Meera Kumbhar",
      age: "42",
      location: "Kutch, Gujarat",
      craft: "Terracotta pottery",
      avatar: "",
    },
  },
  {
    id: "demo-buyer",
    role: "buyer",
    demo: true,
    profile: {
      name: "Ananya Rao",
      age: "29",
      location: "Bengaluru, Karnataka",
      craft: "",
      avatar: "",
    },
  },
  {
    id: "demo-org",
    role: "org",
    demo: true,
    profile: {
      name: "Craft Bazaar Collective",
      age: "",
      location: "New Delhi",
      craft: "Bulk buying for retail stores",
      avatar: "",
    },
  },
];

type Market = {
  products: Product[];
  inquiries: Inquiry[];
  ownedProductIds?: string[];
};

const initialSession: Session = {
  language: null,
  role: null,
  profile: emptyProfile,
  draft: emptyDraft,
  accountId: null,
};

const initialMarket: Market = { products: [], inquiries: [] };

type Ctx = Session &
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
    set: (patch: Partial<Session>) => void;
    setProfile: (patch: Partial<Profile>) => void;
    patchDraft: (patch: Partial<Draft>) => void;
    resetDraft: () => void;
    publishDraft: (status?: Product["status"]) => Promise<Product>;
    /** Mark a listing available again or out of stock. */
    setProductStatus: (id: string, status: Product["status"]) => Promise<void>;
    setProductStock: (
      product: Product,
      status: "published" | "soldout",
      count: number | null,
    ) => Promise<void>;
    /** Remove a listing for good. */
    deleteProduct: (id: string) => void;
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
    /** Every identity saved on this device. */
    accounts: Account[];
    /** Sign in as a saved identity. */
    useAccount: (id: string) => Account | undefined;
    /** Start a fresh empty identity with the chosen role. */
    createAccount: (role: Role, profile?: Profile) => string;
    /** Load one of the ready-made demo identities. */
    startDemo: (id: string) => Account | undefined;
    /** Same person, different side of the market. */
    switchRole: (role: Role) => void;
    /** Forget a saved identity on this device. */
    removeAccount: (id: string) => void;
  };

const StoreContext = createContext<Ctx | null>(null);
const projectScope = import.meta.env["VITE_SUPABASE_URL"] ?? "local";
const SESSION_KEY = `exchange.session.v1:${projectScope}`;
const MARKET_KEY = `exchange.market.v1:${projectScope}`;
const ACCOUNTS_KEY = `exchange.accounts.v1:${projectScope}`;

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
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [guest, setGuest] = useState<boolean | null>(guestPreviewEnabled ? null : false);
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
    if (guest === null) return;
    try {
      const storage = guest ? sessionStorage : localStorage;
      const sessionKey = guest ? previewKey(SESSION_KEY) : SESSION_KEY;
      const marketKey = guest ? previewKey(MARKET_KEY) : MARKET_KEY;
      const accountsKey = guest ? previewKey(ACCOUNTS_KEY) : ACCOUNTS_KEY;
      const cachedSession = storage.getItem(sessionKey);
      if (cachedSession) {
        const parsed = JSON.parse(cachedSession) as Session;
        setSession({
          ...initialSession,
          ...parsed,
          profile: { ...emptyProfile, ...(parsed.profile ?? {}) },
        });
      } else if (guest) {
        const preferences = JSON.parse(
          localStorage.getItem(SESSION_KEY) ?? "{}",
        ) as Partial<Session>;
        setSession({ ...initialSession, language: preferences.language ?? null });
      }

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
      const cachedAccounts = storage.getItem(accountsKey);
      if (cachedAccounts) setAccounts(JSON.parse(cachedAccounts) as Account[]);
    } catch {
      /* Ignore unavailable or corrupted browser storage. */
    }
    setReady(true);
  }, [guest]);

  useEffect(() => {
    if (guest === null) return;
    if (!isSupabaseConfigured()) {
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
          const nextUserId = session?.user.id ?? null;
          if (nextUserId === userId) {
            if (event === "SIGNED_IN")
              queueMicrotask(() => {
                if (alive) void pull();
              });
            return;
          }
          userId = nextUserId;
          setSignedIn(Boolean(nextUserId));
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
    refreshMarket.current = () => {
      if (userId === undefined) return;
      setMarketStatus("loading");
      void pull();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      refreshMarket.current = null;
      authSubscription?.unsubscribe();
      unsubscribeMarket?.();
      window.removeEventListener("focus", onFocus);
    };
  }, [guest]);

  useEffect(() => {
    if (!ready || guest === null) return;
    try {
      storeOnDevice(guest, SESSION_KEY, session);
    } catch {
      /* Storage unavailable. */
    }
  }, [session, ready, guest]);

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
    if (!ready || guest === null) return;
    try {
      storeOnDevice(guest, ACCOUNTS_KEY, accounts);
    } catch {
      /* Storage unavailable. */
    }
  }, [accounts, ready, guest]);

  useEffect(() => {
    document.documentElement.lang = session.language ?? "en";
  }, [session.language]);

  // Keep the saved identity in step with edits made while signed in.
  useEffect(() => {
    if (!ready || !session.accountId || !session.role) return;
    setAccounts((list) =>
      list.map((a) =>
        a.id === session.accountId
          ? { ...a, role: session.role as Role, profile: session.profile }
          : a,
      ),
    );
  }, [ready, session.accountId, session.role, session.profile]);

  const value = useMemo<Ctx>(() => {
    const me = session.profile.name.trim().toLowerCase();
    const owned = market.ownedProductIds ? new Set(market.ownedProductIds) : null;
    const myProducts = market.products.filter((product) =>
      guest
        ? Boolean(owned?.has(product.id))
        : signedIn &&
          (owned
            ? owned.has(product.id)
            : product.status !== "draft" &&
              Boolean(me) &&
              (product.seller?.name ?? "").trim().toLowerCase() === me),
    );

    return {
      ...session,
      ...market,
      accounts,
      ready,
      signedIn: signedIn || guest === true,
      guestPreview: guest === true,
      marketStatus,
      retryMarket: () => refreshMarket.current?.(),
      artisanName: session.profile.name || "Friend",
      myProducts,
      marketProducts: market.products.filter(
        (p) => p.status === "published" || p.status === "soldout",
      ),
      receivedInquiries: market.inquiries.filter(
        (i) => !me || i.sellerName.trim().toLowerCase() === me,
      ),
      sentInquiries: market.inquiries.filter((i) => !!me && i.buyer.trim().toLowerCase() === me),
      set: (patch) => setSession((s) => ({ ...s, ...patch })),
      setProfile: (patch) => setSession((s) => ({ ...s, profile: { ...s.profile, ...patch } })),
      patchDraft: (patch) => setSession((s) => ({ ...s, draft: { ...s.draft, ...patch } })),
      resetDraft: () => setSession((s) => ({ ...s, draft: emptyDraft })),
      publishDraft: async (status = "published") => {
        const d = session.draft;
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
          title: d.title || "Untitled craft",
          description: d.description,
          image: guest
            ? (d.photo ?? "")
            : d.photoId
              ? listingPhotoUrl(d.photoId, d.enhanced ? "studio" : "original")
              : "",
          price: d.price || "0",
          stockCount: d.stockCount ?? null,
          status: status === "published" && d.stockCount === 0 ? "soldout" : status,
          category: d.category,
          material: d.material,
          craft: d.craft,
          keywords: d.keywords,
          createdAt: Date.now(),
          seller: { ...session.profile },
        };
        if (!guest) {
          if (!signedIn) throw new Error("Sign in to publish this listing.");
          await saveProduct(product);
        }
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
        if (!guest) {
          if (!signedIn) throw new Error("Sign in to send this inquiry.");
          await saveInquiry(inquiry);
        }
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.some((item) => item.id === id)
            ? m.inquiries
            : [inquiry, ...m.inquiries],
        }));
        return id;
      },
      signOut: () => {
        try {
          if (guest) {
            for (const key of [SESSION_KEY, MARKET_KEY, ACCOUNTS_KEY])
              sessionStorage.removeItem(previewKey(key));
            setReady(false);
          } else {
            localStorage.removeItem(SESSION_KEY);
          }
        } catch {
          /* storage unavailable */
        }
        setSession((s) => ({ ...initialSession, language: s.language }));
      },
      useAccount: (id) => {
        const acc = accounts.find((a) => a.id === id);
        if (acc)
          setSession((s) => ({
            ...s,
            accountId: acc.id,
            role: acc.role,
            profile: { ...emptyProfile, ...acc.profile },
            draft: emptyDraft,
          }));
        return acc;
      },
      createAccount: (role, profile) => {
        const id = `a${Date.now()}`;
        const p = { ...emptyProfile, ...(profile ?? {}) };
        setAccounts((list) => [
          ...list,
          { id, role, profile: p, demo: false, createdAt: Date.now() },
        ]);
        setSession((s) => ({
          ...s,
          accountId: id,
          role,
          profile: p,
          draft: profile ? s.draft : emptyDraft,
        }));
        return id;
      },
      startDemo: (id) => {
        const seed = DEMO_ACCOUNTS.find((d) => d.id === id);
        if (!seed) return undefined;
        const existing = accounts.find((a) => a.id === id);
        const acc: Account = existing ?? { ...seed, createdAt: Date.now() };
        if (!existing) setAccounts((list) => [...list, acc]);
        setSession((s) => ({
          ...s,
          accountId: acc.id,
          role: acc.role,
          profile: { ...emptyProfile, ...acc.profile },
          draft: emptyDraft,
        }));
        return acc;
      },
      switchRole: (role) => setSession((s) => ({ ...s, role })),
      removeAccount: (id) => {
        setAccounts((list) => list.filter((a) => a.id !== id));
        setSession((s) => (s.accountId === id ? { ...initialSession, language: s.language } : s));
      },
      setProductStatus: async (id, status) => {
        if (!guest) {
          if (!signedIn) throw new Error("Sign in to update stock.");
          await patchProductStatus(id, status);
        }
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
        if (!guest) {
          if (!signedIn) throw new Error("Sign in to update stock.");
          await saveProductStock(product, status, count);
        }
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
      deleteProduct: (id) => {
        setMarket((m) => ({
          ...m,
          products: m.products.filter((p) => p.id !== id),
        }));
        if (signedIn && !guest) void deleteProductRemote(id);
      },
      setInquiryStatus: async (id, status) => {
        if (!guest) {
          if (!signedIn) throw new Error("Sign in to update this inquiry.");
          await saveInquiryStatus(id, status);
        }
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) => (x.id === id ? { ...x, status } : x)),
        }));
      },
      replyToInquiry: async (id, requestId, text) => {
        if (!guest && !signedIn) throw new Error("Sign in to reply.");
        const reply = guest
          ? { id: requestId, text, at: Date.now() }
          : await saveInquiryReply(id, requestId, text);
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
          : await sendExchangeOffer(id, offer, expectedCount);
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
          if (!signedIn) throw new Error("Sign in to accept this offer.");
          price = await acceptExchangeOffer(id, side, expectedCount, expectedPrice);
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
  }, [session, market, accounts, ready, signedIn, marketStatus, guest]);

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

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
import { guestPreviewEnabled, readGuestPreview } from "@/lib/guest-preview.functions";
import { listingPhotoUrl } from "@/lib/listing-photos";
import { hasListingDetails, isListingPrice } from "@/lib/validate";
import {
  deleteProductRemote,
  fetchMarket,
  patchInquiry,
  patchProductStatus,
  saveInquiry,
  saveProduct,
  subscribeMarket,
} from "@/lib/market-sync";

export type LangCode = "hi" | "en" | "kn" | "ta" | "te" | "mr";
export type Role = "artisan" | "buyer" | "org";

export type Costs = {
  material: string;
  labour: string;
  other: string;
  days: string;
};

export type Draft = {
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
  by: "buyer" | "artisan";
  price: string;
  note: string;
  at: number;
};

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
    set: (patch: Pick<Session, "language">) => void;
    setProfile: (patch: Partial<Profile>) => void;
    patchDraft: (patch: Partial<Draft>) => void;
    resetDraft: () => void;
    publishDraft: (status?: Product["status"]) => Promise<Product>;
    /** Mark a listing available again or out of stock. */
    setProductStatus: (id: string, status: Product["status"]) => Promise<void>;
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

    setInquiryStatus: (id: string, status: Inquiry["status"]) => Promise<void>;
    /** Put a new price on the table from either side. */
    addOffer: (id: string, offer: Omit<Offer, "at">) => Promise<void>;
    /** Both sides settle on a final price. */
    acceptOffer: (id: string, price: string) => Promise<void>;
    signOut: () => void;
    profiles: SavedProfile[];
    selectProfile: (id: string) => void;
    addProfile: (role: Role, profile: Profile) => void;
  };

const StoreContext = createContext<Ctx | null>(null);
const projectScope = readPublicConfig().supabaseUrl || "local";
const SESSION_KEY = `exchange.session.v1:${projectScope}`;
const MARKET_KEY = `exchange.market.v1:${projectScope}`;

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
    const saveMarket = async (write: () => Promise<void>) => {
      if (guest) return;
      if (!accountId || currentAccount.current !== accountId) {
        throw new Error("Sign in to save this change.");
      }
      await write();
      if (currentAccount.current !== accountId)
        throw new Error("Your session changed. Reload the page to continue.");
    };

    return {
      ...(ready ? session : initialSession),
      ...market,
      ready,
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
      set: (patch) => setSession((s) => ({ ...s, ...patch })),
      setProfile: (patch) => setSession((s) => ({ ...s, profile: { ...s.profile, ...patch } })),
      patchDraft: (patch) => setSession((s) => ({ ...s, draft: { ...s.draft, ...patch } })),
      resetDraft: () => setSession((s) => ({ ...s, draft: emptyDraft })),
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
          status,
          category: d.category,
          material: d.material,
          craft: d.craft,
          keywords: d.keywords,
          createdAt: Date.now(),
          seller: { ...session.profile },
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
        const id = `i${Date.now()}`;
        const product = market.products.find((p) => p.id === i.productId);
        const offerPrice = (i.offerPrice ?? "").replace(/[^\d]/g, "");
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
          kind: i.kind ?? "single",
          orgName: i.orgName ?? "",
          deadline: i.deadline ?? "",
          deliverTo: i.deliverTo ?? "",
          offers: offerPrice
            ? [
                {
                  by: "buyer" as const,
                  price: offerPrice,
                  note: i.message,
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
          products: m.products.map((p) => (p.id === id ? { ...p, status } : p)),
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
        await saveMarket(() => patchInquiry(id, { status }));
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) => (x.id === id ? { ...x, status } : x)),
        }));
      },
      addOffer: async (id, offer) => {
        const current = market.inquiries.find((x) => x.id === id);
        const offers = [...(current?.offers ?? []), { ...offer, at: Date.now() }];
        const status: Inquiry["status"] =
          current?.status === "accepted" ? "accepted" : "negotiating";
        await saveMarket(() => patchInquiry(id, { offerPrice: offer.price, status, offers }));
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) =>
            x.id === id ? { ...x, offerPrice: offer.price, status, offers } : x,
          ),
        }));
      },
      acceptOffer: async (id, price) => {
        await saveMarket(() =>
          patchInquiry(id, {
            agreedPrice: price,
            offerPrice: price,
            status: "accepted",
          }),
        );
        setMarket((m) => ({
          ...m,
          inquiries: m.inquiries.map((x) =>
            x.id === id ? { ...x, agreedPrice: price, offerPrice: price, status: "accepted" } : x,
          ),
        }));
      },
    };
  }, [session, market, ready, signedIn, marketStatus, guest, accountId]);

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

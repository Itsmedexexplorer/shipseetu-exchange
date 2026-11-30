import { Link, useLocation } from "@tanstack/react-router";
import {
  AudioLines,
  CircleUserRound,
  Compass,
  LogIn,
  MessagesSquare,
  PackageOpen,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

const explore = { to: "/market", key: "nav.explore", Icon: Compass } as const;
const profile = { to: "/profile", key: "nav.profile", Icon: CircleUserRound } as const;
const artisanItems = [
  { to: "/home", key: "studio.nav", Icon: AudioLines },
  explore,
  { to: "/catalog", key: "nav.catalog", Icon: PackageOpen },
  { to: "/orders", key: "nav.orders", Icon: MessagesSquare },
  profile,
] as const;
const buyerItems = [
  explore,
  { to: "/orders", key: "nav.inquiries", Icon: MessagesSquare },
  profile,
] as const;
const guestItems = [explore, { to: "/auth", key: "market.signIn", Icon: LogIn }] as const;

export function useWorkspaceNavigation() {
  const { role, signedIn, guestPreview } = useShilp();
  return signedIn || guestPreview ? (role === "artisan" ? artisanItems : buyerItems) : guestItems;
}

export function OrderBadge() {
  const t = useT();
  const { unreadOrders } = useShilp();
  const count = Object.keys(unreadOrders).length;
  if (!count) return null;
  return (
    <span className="inline-grid min-w-5 place-items-center rounded-full bg-sky-700 px-1 text-xs font-bold text-white dark:bg-sky-300 dark:text-sky-950">
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">
        {count} {t("orders.updates")}
      </span>
    </span>
  );
}

export function BottomNav() {
  const t = useT();
  const items = useWorkspaceNavigation();
  const pathname = useLocation({ select: (location) => location.pathname });
  const dock = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
    const pane = dock.current?.closest<HTMLElement>("[data-workspace-scroll]");
    if (!pane) return;
    let concealed = false;
    let pivot = Math.max(0, pane.scrollTop);
    const onScroll = () => {
      const y = Math.max(0, pane.scrollTop);
      if (y <= 16) {
        pivot = y;
        concealed = false;
      } else if (concealed) {
        pivot = Math.max(pivot, y);
        if (pivot - y < 24) return;
        pivot = y;
        concealed = false;
      } else {
        pivot = Math.min(pivot, y);
        if (y - pivot < 48) return;
        pivot = y;
        concealed = true;
      }
      setHidden(concealed);
    };
    pane.addEventListener("scroll", onScroll, { passive: true });
    return () => pane.removeEventListener("scroll", onScroll);
  }, [pathname]);

  return (
    <nav
      ref={dock}
      className="mobile-dock"
      data-dock-hidden={hidden}
      aria-label={t("nav.main")}
      data-mobile-nav
    >
      <div className="mobile-dock__capsule">
        {items.map(({ to, key, Icon }) => (
          <Link key={to} to={to} className="press mobile-dock__link relative">
            <Icon size={19} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{t(key)}</span>
            {to === "/orders" ? (
              <span className="absolute right-1 top-0">
                <OrderBadge />
              </span>
            ) : null}
          </Link>
        ))}
      </div>
    </nav>
  );
}

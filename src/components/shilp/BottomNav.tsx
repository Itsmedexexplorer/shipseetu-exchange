import { Link } from "@tanstack/react-router";
import {
  AudioLines,
  CircleUserRound,
  Compass,
  LogIn,
  MessagesSquare,
  PackageOpen,
} from "lucide-react";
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

export function BottomNav() {
  const t = useT();
  const { role, signedIn } = useShilp();
  const items = signedIn ? (role === "artisan" ? artisanItems : buyerItems) : guestItems;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
      aria-label={t("nav.main")}
      data-mobile-nav
    >
      <div className="flex w-full max-w-[28rem] items-center justify-between gap-1 rounded-[1.45rem] border border-forest/15 bg-ivory/96 p-1.5 shadow-[0_8px_28px_-20px_rgba(24,55,44,.45)] backdrop-blur-lg">
        {items.map(({ to, key, Icon }) => (
          <Link
            key={to}
            to={to}
            className="press flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1rem] px-1 py-1 text-forest/78"
            activeProps={{ className: "bg-patina text-forest" }}
          >
            <Icon size={19} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span className="max-w-full truncate text-xs font-semibold">{t(key)}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

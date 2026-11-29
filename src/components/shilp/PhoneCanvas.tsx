import { Link, useLocation } from "@tanstack/react-router";
import {
  AudioLines,
  CircleUserRound,
  Compass,
  LogIn,
  MessagesSquare,
  PackageOpen,
} from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

const wideRoutes = new Set(["/market", "/catalog", "/orders", "/profile", "/home"]);

export function PhoneCanvas({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { guestPreview } = useShilp();
  const t = useT();
  const detail = pathname.startsWith("/product/");
  const marketplace = pathname === "/market" || detail;
  const inventory = pathname === "/catalog";
  const wide = wideRoutes.has(pathname) || marketplace;

  return (
    <div
      className="shilp-shell min-h-dvh bg-ivory"
      data-layout={wide ? "workspace" : "task"}
      data-surface={
        detail
          ? "listing"
          : marketplace
            ? "market"
            : pathname === "/onboarding"
              ? "onboarding"
              : undefined
      }
    >
      {marketplace || inventory ? (
        <a href="#workspace-content" className="workspace-skip-link">
          {t("workspace.skip")}
        </a>
      ) : null}
      {wide ? <WorkspaceNav marketplace={marketplace} /> : null}
      {guestPreview && pathname !== "/auth" && pathname !== "/" ? (
        <p className="border-b border-forest/10 bg-patina px-5 py-1.5 text-center text-xs font-semibold text-forest">
          {t("guest.notice")}
        </p>
      ) : null}
      <div data-phone-frame>
        <div>
          <div className="flex min-h-dvh flex-col">{children}</div>
        </div>
      </div>
    </div>
  );
}

function WorkspaceNav({ marketplace }: { marketplace: boolean }) {
  const t = useT();
  const { role, signedIn } = useShilp();
  return (
    <header className="hidden items-center border-b border-forest/12 px-8 desktop:flex">
      <div
        className={`mx-auto flex min-h-18 w-full flex-wrap items-center justify-between gap-4 ${marketplace ? "max-w-[98.5rem]" : "max-w-6xl"}`}
      >
        <Link to="/" className="flex min-h-12 items-center gap-2 font-brand text-2xl text-forest">
          <img src="/favicon.png" alt="" width="34" height="34" /> ShilpSetu
        </Link>
        <nav aria-label="Workspace" className="flex items-center gap-2 font-semibold text-forest">
          <Link
            to="/market"
            className="press flex min-h-11 items-center gap-1.5 rounded-full px-3.5"
            activeProps={{ className: "bg-patina" }}
          >
            <Compass size={17} strokeWidth={1.75} aria-hidden="true" /> {t("market.name")}
          </Link>
          {signedIn && role === "artisan" ? (
            <>
              <Link
                to="/home"
                className="press flex min-h-11 items-center gap-1.5 rounded-full px-3.5"
                activeProps={{ className: "bg-patina" }}
              >
                <AudioLines size={17} strokeWidth={1.75} aria-hidden="true" /> {t("studio.nav")}
              </Link>
              <Link
                to="/catalog"
                className="press flex min-h-11 items-center gap-1.5 rounded-full px-3.5"
                activeProps={{ className: "bg-patina" }}
              >
                <PackageOpen size={17} strokeWidth={1.75} aria-hidden="true" />{" "}
                {t("studio.inventory")}
              </Link>
            </>
          ) : null}
          {signedIn ? (
            <>
              <Link
                to="/orders"
                className="press flex min-h-11 items-center gap-1.5 rounded-full px-3.5"
                activeProps={{ className: "bg-patina" }}
              >
                <MessagesSquare size={17} strokeWidth={1.75} aria-hidden="true" />{" "}
                {t(role === "artisan" ? "nav.orders" : "nav.inquiries")}
              </Link>
              <Link
                to="/profile"
                className="press flex min-h-11 items-center gap-1.5 rounded-full px-3.5"
                activeProps={{ className: "bg-patina" }}
              >
                <CircleUserRound size={17} strokeWidth={1.75} aria-hidden="true" />{" "}
                {t("nav.profile")}
              </Link>
            </>
          ) : (
            <Link
              to="/auth"
              className="press flex min-h-11 items-center gap-1.5 rounded-full border border-forest/30 px-4"
            >
              <LogIn size={17} strokeWidth={1.75} aria-hidden="true" /> {t("market.signIn")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

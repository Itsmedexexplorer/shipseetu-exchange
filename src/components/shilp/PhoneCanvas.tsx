import { Link, useLocation } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { OrderBadge, useWorkspaceNavigation } from "@/components/shilp/BottomNav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

const wideRoutes = new Set(["/market", "/catalog", "/orders", "/profile", "/home"]);

export function PhoneCanvas({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { guestPreview } = useShilp();
  const t = useT();
  const detail = pathname.startsWith("/product/");
  const marketplace = pathname === "/market" || detail;
  const wide = wideRoutes.has(pathname) || detail;
  const paneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pane = paneRef.current;
    if (!wide || !pane) return;

    let heading: HTMLElement | null = null;
    const measure = () => {
      pane.style.setProperty("--workspace-heading-height", `${heading?.offsetHeight ?? 0}px`);
    };
    const sizes = new ResizeObserver(measure);
    const findHeading = () => {
      const next = pane.querySelector<HTMLElement>("[data-workspace-heading]");
      if (next === heading) return;
      if (heading) sizes.unobserve(heading);
      heading = next;
      if (heading) sizes.observe(heading);
      measure();
    };
    const contents = new MutationObserver(findHeading);
    contents.observe(pane, { childList: true, subtree: true });
    findHeading();

    let reveal = 0;
    const keepFocusVisible = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        target.closest("[data-workspace-heading], [data-mobile-nav]") ||
        target.id === "workspace-content"
      )
        return;
      cancelAnimationFrame(reveal);
      reveal = requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        const viewport = pane.getBoundingClientRect();
        const top = Math.max(viewport.top, heading?.getBoundingClientRect().bottom ?? 0) + 8;
        const dock = pane.querySelector<HTMLElement>("[data-mobile-nav]");
        const dockTop = dock?.getBoundingClientRect().top;
        const bottom = Math.min(viewport.bottom, dockTop || viewport.bottom) - 8;
        const focused = target.getBoundingClientRect();
        if (focused.top < top) pane.scrollBy({ top: focused.top - top });
        else if (focused.bottom > bottom && focused.height < bottom - top) {
          pane.scrollBy({ top: focused.bottom - bottom });
        }
      });
    };
    pane.addEventListener("focusin", keepFocusVisible);
    return () => {
      cancelAnimationFrame(reveal);
      pane.removeEventListener("focusin", keepFocusVisible);
      sizes.disconnect();
      contents.disconnect();
      pane.style.removeProperty("--workspace-heading-height");
    };
  }, [wide, pathname]);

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
      {wide ? (
        <>
          <a href="#workspace-content" className="workspace-skip-link">
            {t("workspace.skip")}
          </a>
          <WorkspaceNav marketplace={marketplace} guestPreview={guestPreview} showMenu={detail} />
        </>
      ) : null}
      {!wide && guestPreview && pathname !== "/auth" && pathname !== "/" ? (
        <p className="workspace-guest">{t("guest.notice")}</p>
      ) : null}
      <div
        ref={paneRef}
        data-phone-frame
        data-workspace-scroll={wide ? "" : undefined}
        data-scroll-restoration-id={wide ? "shilpsetu-workspace" : undefined}
      >
        <div>
          <div className="flex min-h-dvh flex-col">{children}</div>
        </div>
      </div>
    </div>
  );
}

function WorkspaceNav({
  marketplace,
  guestPreview,
  showMenu,
}: {
  marketplace: boolean;
  guestPreview: boolean;
  showMenu: boolean;
}) {
  const t = useT();
  const items = useWorkspaceNavigation();
  return (
    <header className="workspace-navbar" data-workspace-nav>
      <div
        className={`workspace-navbar__inner ${marketplace ? "workspace-navbar__inner--wide" : ""}`}
      >
        <Link to="/" className="workspace-brand font-brand">
          <img src="/favicon.png" alt="" width="34" height="34" /> ShilpSetu
        </Link>
        <nav aria-label={t("nav.main")} className="workspace-navbar__links">
          {items.map(({ to, key }) => (
            <Link key={to} to={to} className="press workspace-tab">
              {t(key)}
              {to === "/orders" ? (
                <span className="ml-1.5">
                  <OrderBadge />
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        {showMenu ? (
          <div className="workspace-navbar__menu">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="press matte-icon" aria-label={t("nav.main")}>
                  <Menu size={22} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44" aria-label={t("nav.main")}>
                {items.map(({ to, key, Icon }) => (
                  <DropdownMenuItem key={to} asChild className="min-h-11">
                    <Link to={to}>
                      <Icon size={17} aria-hidden="true" /> {t(key)}
                      {to === "/orders" ? <OrderBadge /> : null}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
      </div>
      {guestPreview ? <p className="workspace-guest">{t("guest.notice")}</p> : null}
    </header>
  );
}

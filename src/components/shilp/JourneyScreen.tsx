import { Indicator, Item } from "@radix-ui/react-radio-group";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

type BackRoute = "/" | "/onboarding" | "/language" | "/role" | "/market" | "/profile" | "/accounts";

export function JourneyHeader({
  back,
  showSignIn,
  className = "max-w-[32rem]",
}: {
  back: BackRoute;
  showSignIn?: boolean;
  className?: string;
}) {
  const t = useT();
  const { signedIn } = useShilp();
  return (
    <header
      className={`mx-auto grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-5 pt-[max(1rem,env(safe-area-inset-top))] ${className}`}
    >
      <Link
        to={back}
        aria-label={t("common.back")}
        className="press grid size-11 place-items-center rounded-full border border-forest/20"
      >
        <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
      </Link>
      <Link to="/" className="flex min-h-11 items-center justify-center gap-1.5 font-brand text-xl">
        <img src="/favicon.png" alt="" width={27} height={27} /> ShilpSetu
      </Link>
      {showSignIn && !signedIn ? (
        <Link
          to="/auth"
          className="press flex min-h-11 items-center justify-self-end text-right text-sm font-bold underline underline-offset-4"
        >
          {t("market.signIn")}
        </Link>
      ) : null}
    </header>
  );
}

export function JourneyScreen({
  back,
  title,
  description,
  children,
  footer,
  showSignIn,
}: {
  back: BackRoute;
  title: string;
  description?: string;
  children: ReactNode;
  footer: ReactNode;
  showSignIn?: boolean;
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-ivory text-forest">
      <JourneyHeader back={back} {...(showSignIn ? { showSignIn } : {})} />
      <div className="mx-auto flex w-full max-w-[32rem] flex-1 flex-col px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7">
        <div className="mb-6">
          <h1 className="text-balance text-[clamp(2.15rem,7vw,3.05rem)] leading-[1.07] font-bold">
            {title}
          </h1>
          {description ? (
            <p className="mt-2 max-w-[36ch] text-base text-forest/78">{description}</p>
          ) : null}
        </div>
        {children}
        <div className="mt-auto pt-7">{footer}</div>
      </div>
    </main>
  );
}

export function ChoiceRow({
  children,
  ...props
}: Omit<ComponentProps<typeof Item>, "className" | "asChild">) {
  return (
    <Item
      {...props}
      className="press flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border border-forest/18 bg-surface/60 px-3.5 py-2.5 text-left text-forest disabled:cursor-default data-[state=checked]:border-forest data-[state=checked]:bg-patina"
    >
      {children}
      <span
        aria-hidden="true"
        className="ml-auto grid size-5 shrink-0 place-items-center rounded-full border border-forest/40"
      >
        <Indicator className="grid size-5 place-items-center rounded-full bg-forest text-ivory">
          <Check size={13} strokeWidth={2.5} />
        </Indicator>
      </span>
    </Item>
  );
}

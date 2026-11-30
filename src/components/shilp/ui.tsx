import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { cleanText, digitsOnly, LIMITS } from "@/lib/validate";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export function Screen({
  children,
  tone = "ivory",
  className,
}: {
  children: ReactNode;
  tone?: "ivory" | "forest" | "black";
  className?: string;
}) {
  const tones = {
    ivory: "bg-ivory text-charcoal",
    forest: "bg-forest-deep text-ivory",
    black: "bg-black text-white",
  };
  return (
    <div className={cn("flex min-h-full min-w-0 flex-col", tones[tone], className)}>{children}</div>
  );
}

export function TopBar({
  title,
  step,
  onBack,
  dark,
}: {
  title?: string;
  step?: string;
  onBack?: () => void;
  dark?: boolean;
}) {
  const router = useRouter();
  const t = useT();
  return (
    <div className="flex items-center gap-3 px-5 pt-5 pb-2">
      <button
        aria-label={t("common.back")}
        onClick={() => (onBack ? onBack() : router.history.back())}
        className={cn(
          "press grid h-11 w-11 shrink-0 place-items-center rounded-full border",
          dark ? "border-white/20 text-white" : "border-charcoal/15 text-charcoal",
        )}
      >
        <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        {title ? <p className="truncate text-sm font-semibold opacity-75">{title}</p> : null}
      </div>
      {step ? (
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
            dark ? "bg-white/10 text-white" : "bg-forest/10 text-forest",
          )}
        >
          {step}
        </span>
      ) : null}
    </div>
  );
}

export function Title({
  children,
  sub,
  className,
}: {
  children: ReactNode;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("px-5 pt-4 pb-6", className)}>
      <h1 className="text-balance text-[clamp(2.05rem,7vw,2.65rem)] leading-[1.08] font-bold">
        {children}
      </h1>
      {sub ? <p className="mt-2 max-w-[44ch] text-base opacity-78">{sub}</p> : null}
    </div>
  );
}

export function WorkspaceHeading({
  title,
  description,
  actions,
  art,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  art?: "market" | "inventory" | "studio" | "profile" | "orders" | "product";
  children?: ReactNode;
}) {
  return (
    <header className="workspace-heading" data-workspace-heading>
      {art ? (
        <div className="craft-photo workspace-heading__art" data-craft={art} aria-hidden="true" />
      ) : null}
      <div className="workspace-heading__line">
        <div className="min-w-0">
          <h1 className="font-brand workspace-title">{title}</h1>
          {description ? <p className="workspace-heading__description">{description}</p> : null}
        </div>
        {actions ? <div className="workspace-heading__actions">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "forest" | "ghost" | "outline";
  icon?: ReactNode;
};

export function Btn({ variant = "primary", icon, className, children, ...rest }: BtnProps) {
  const variants = {
    primary: "bg-terracotta text-on-clay",
    forest: "bg-forest text-ivory",
    ghost: "bg-transparent text-current underline underline-offset-4",
    outline: "border border-current bg-transparent text-current",
  };
  return (
    <button
      {...rest}
      className={cn(
        "press inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-center text-base font-bold disabled:cursor-default disabled:opacity-55",
        variants[variant],
        (variant === "primary" || variant === "forest") && "matte-press-primary",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 mt-auto space-y-2 border-t bg-ivory px-5 pt-4 pb-6">
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  onChange,
  maxLength,
  inputMode,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string | null;
}) {
  const numeric = inputMode === "numeric";
  const cap = maxLength ?? (numeric ? LIMITS.price : LIMITS.name * 2);
  return (
    <label className="block">
      <span className="text-sm font-semibold opacity-80">{label}</span>
      <input
        {...rest}
        inputMode={inputMode}
        maxLength={cap}
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          const next = numeric ? digitsOnly(e.target.value, cap) : cleanText(e.target.value, cap);
          if (next !== e.target.value) e.target.value = next;
          onChange?.(e);
        }}
        className={cn(
          "mt-1.5 min-h-13 w-full rounded-[0.95rem] border bg-surface/80 px-3.5 text-base font-medium placeholder:text-forest/65 focus-visible:outline-forest/60",
          error ? "border-destructive" : "border-forest/28",
        )}
      />
      {error ? (
        <span className="mt-1 block text-xs font-semibold text-destructive">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs opacity-55">{hint}</span>
      ) : null}
    </label>
  );
}

export function AreaField({
  label,
  value,
  onChange,
  rows = 5,
  maxLength = LIMITS.message,
  required,
  readOnly,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  maxLength?: number;
  required?: boolean;
  readOnly?: boolean;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-sm font-semibold opacity-80">
        {label}
        <span className="tabular-nums">
          {value.length}/{maxLength}
        </span>
      </span>
      <textarea
        rows={rows}
        required={required}
        readOnly={readOnly}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(cleanText(e.target.value, maxLength))}
        className="mt-1.5 w-full rounded-[0.95rem] border border-forest/28 bg-surface/80 p-3.5 text-base leading-relaxed focus-visible:outline-forest/60"
      />
    </label>
  );
}

export function AiBadge({ children = "AI Generated" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron px-3 py-1.5 text-xs font-extrabold text-on-saffron">
      ✦ {children}
    </span>
  );
}

export function Motif({ className }: { className?: string }) {
  return <div className={cn("motif-band h-1.5 w-24 rounded-full", className)} />;
}

export function ErrorNote({
  message,
  onRetry,
  onSkip,
}: {
  message: string;
  onRetry: () => void;
  onSkip?: () => void;
}) {
  return (
    <div className="rounded-2xl border-2 border-destructive/25 bg-destructive/8 p-4">
      <p className="text-sm font-semibold">{message}</p>
      <p className="mt-1 text-xs opacity-70">Your product information is safe.</p>
      <div className="mt-3 flex gap-2">
        <button
          onClick={onRetry}
          className="press rounded-xl bg-charcoal px-4 py-2 text-sm font-bold text-ivory"
        >
          Retry
        </button>
        {onSkip ? (
          <button
            onClick={onSkip}
            className="press rounded-xl border-2 border-charcoal/20 px-4 py-2 text-sm font-bold"
          >
            Continue with saved info
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function StatusChip({ status }: { status: "published" | "draft" | "soldout" }) {
  const t = useT();
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[0.68rem] font-extrabold tracking-wide uppercase",
        status === "published"
          ? "bg-forest text-ivory"
          : status === "soldout"
            ? "bg-terracotta text-on-clay"
            : "bg-sand text-charcoal/70 ring-1 ring-charcoal/10",
      )}
    >
      {t(status === "draft" ? "catalog.drafts" : `catalog.${status}`)}
    </span>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-forest/15 bg-patina/50 px-5 py-8 text-center">
      <h3 className="text-lg font-extrabold">{title}</h3>
      <p className="mx-auto mt-1 max-w-[28ch] text-sm opacity-75">{body}</p>
    </div>
  );
}

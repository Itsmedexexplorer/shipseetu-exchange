import { Item } from "@radix-ui/react-radio-group";
import { useHydrated } from "@tanstack/react-router";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RadioGroup } from "@/components/ui/radio-group";
import { appearances, isAppearance, useAppearance } from "@/lib/appearance";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const icons = { system: Monitor, light: Sun, dark: Moon };

export function AppearanceControl({
  compact,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { preference, setPreference } = useAppearance();
  const hydrated = useHydrated();
  const t = useT();
  const label = t("appearance.label");
  const choose = (value: string) => {
    if (isAppearance(value)) setPreference(value);
  };

  if (compact) {
    const Icon = icons[preference];
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={label}
            title={label}
            disabled={!hydrated}
            className={cn(
              "press grid size-11 shrink-0 place-items-center rounded-full border border-current/25",
              className,
            )}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label={label} className="min-w-36 rounded-xl p-1.5">
          <DropdownMenuRadioGroup value={preference} onValueChange={choose}>
            {appearances.map((mode) => {
              const ModeIcon = icons[mode];
              return (
                <DropdownMenuRadioItem
                  key={mode}
                  value={mode}
                  className="min-h-11 gap-2 rounded-lg"
                >
                  <ModeIcon size={17} strokeWidth={1.75} aria-hidden="true" />
                  {t(`appearance.${mode}`)}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <fieldset className={className}>
      <legend className="mb-2 font-semibold">{label}</legend>
      <RadioGroup
        aria-label={label}
        value={preference}
        onValueChange={choose}
        disabled={!hydrated}
        className="grid-cols-3 gap-1 rounded-[1.15rem] border border-forest/15 bg-surface/65 p-1"
      >
        {appearances.map((mode) => {
          const Icon = icons[mode];
          return (
            <Item
              key={mode}
              value={mode}
              className="press flex min-h-11 min-w-0 flex-wrap items-center justify-center gap-1.5 rounded-xl px-1.5 py-1 text-center text-sm font-semibold text-forest data-[state=checked]:bg-forest data-[state=checked]:text-ivory"
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              {t(`appearance.${mode}`)}
            </Item>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}

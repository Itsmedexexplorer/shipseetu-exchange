import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AppearanceContext,
  appearanceStorageKey,
  browserThemeColors,
  isAppearance,
  systemAppearanceQuery,
  type Appearance,
  type ResolvedAppearance,
} from "@/lib/appearance";

type CurrentAppearance = {
  preference: Appearance;
  resolved: ResolvedAppearance;
};

function readPreference(): Appearance {
  try {
    const stored = window.localStorage.getItem(appearanceStorageKey);
    if (isAppearance(stored)) return stored;
  } catch {
    // The mode can still change for this tab when browser storage is unavailable.
  }
  return "system";
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<CurrentAppearance>({
    preference: "system",
    resolved: "light",
  });
  const livePreference = useRef<Appearance>("system");
  const syncAppearance = useCallback((preference: Appearance, systemDark: boolean) => {
    const resolved = preference === "system" ? (systemDark ? "dark" : "light") : preference;
    livePreference.current = preference;
    document.documentElement.classList.toggle("dark", resolved === "dark");
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", browserThemeColors[resolved]);
    setCurrent({ preference, resolved });
  }, []);

  useEffect(() => {
    const media = window.matchMedia(systemAppearanceQuery);
    const updateSystem = () => syncAppearance(livePreference.current, media.matches);
    const updatePreference = (event: StorageEvent) => {
      if (event.key === appearanceStorageKey || event.key === null) {
        syncAppearance(readPreference(), media.matches);
      }
    };
    syncAppearance(readPreference(), media.matches);
    media.addEventListener("change", updateSystem);
    window.addEventListener("storage", updatePreference);
    return () => {
      media.removeEventListener("change", updateSystem);
      window.removeEventListener("storage", updatePreference);
    };
  }, [syncAppearance]);

  return (
    <AppearanceContext.Provider
      value={{
        ...current,
        setPreference(value) {
          try {
            window.localStorage.setItem(appearanceStorageKey, value);
          } catch {
            // Keep the active appearance for this tab.
          }
          syncAppearance(value, window.matchMedia(systemAppearanceQuery).matches);
        },
      }}
    >
      {children}
    </AppearanceContext.Provider>
  );
}

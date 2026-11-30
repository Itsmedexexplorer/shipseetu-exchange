import { createContext, useContext } from "react";

export const appearances = ["system", "light", "dark"] as const;
export type Appearance = (typeof appearances)[number];
export type ResolvedAppearance = Exclude<Appearance, "system">;

export const AppearanceContext = createContext<{
  preference: Appearance;
  resolved: ResolvedAppearance;
  setPreference: (value: Appearance) => void;
} | null>(null);

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error("Appearance context missing");
  return value;
}

export const appearanceStorageKey = "shilpsetu.appearance";
export const systemAppearanceQuery = "(prefers-color-scheme: dark)";
export const browserThemeColors = { light: "#FFFFFF", dark: "#101010" };

export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}

// Run before styles paint, including on error documents without a hydrated app.
export const appearanceScript = `(() => {
  let preference;
  try { preference = localStorage.getItem(${JSON.stringify(appearanceStorageKey)}); } catch {}
  const dark = preference === "dark" ||
    (preference !== "light" && matchMedia(${JSON.stringify(systemAppearanceQuery)}).matches);
  document.documentElement.classList.toggle("dark", dark);
  let themeColor = document.querySelector('meta[name="theme-color"]');
  if (!themeColor) {
    themeColor = document.createElement("meta");
    themeColor.name = "theme-color";
    document.head.appendChild(themeColor);
  }
  themeColor.content = dark ? ${JSON.stringify(browserThemeColors.dark)} : ${JSON.stringify(browserThemeColors.light)};
})();`;

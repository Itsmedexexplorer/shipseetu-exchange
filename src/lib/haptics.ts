const duration = { tap: 16, capture: 25, success: 35 } as const;

export function haptic(kind: keyof typeof duration = "tap") {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function" &&
    navigator.userActivation?.hasBeenActive !== false &&
    document.visibilityState === "visible"
  ) {
    navigator.vibrate(duration[kind]);
  }
}

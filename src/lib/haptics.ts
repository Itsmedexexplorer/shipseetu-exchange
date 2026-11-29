const duration = { tap: 12, capture: 22, success: 35 } as const;

export function haptic(kind: keyof typeof duration = "tap") {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(duration[kind]);
  }
}

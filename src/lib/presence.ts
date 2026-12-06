export type PresenceState = "unmounted" | "open" | "closing";

export function nextPresenceState(current: PresenceState, show: boolean): PresenceState {
  if (show) return "open";
  if (current === "open" || current === "closing") return "closing";
  return "unmounted";
}

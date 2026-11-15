import {
  mdiAlertCircleOutline,
  mdiBattery,
  mdiBattery20,
  mdiBattery50,
  mdiBatteryAlertVariantOutline,
  mdiBatteryUnknown,
  mdiCloudOffOutline,
  mdiHelpCircleOutline,
  mdiMoleculeCo,
  mdiSmokeDetectorVariant,
  mdiSmokeDetectorVariantAlert,
  mdiVolumeOff,
} from "@mdi/js";
import type { BatteryLevel, DetectorState } from "./types";

export const DEFAULT_STATE_ICONS: Record<DetectorState, string> = {
  ok: mdiSmokeDetectorVariant,
  alarm: mdiSmokeDetectorVariantAlert,
  co_alarm: mdiMoleculeCo,
  muted: mdiVolumeOff,
  fault: mdiAlertCircleOutline,
  offline: mdiCloudOffOutline,
  unknown: mdiHelpCircleOutline,
};

export const BATTERY_ICONS: Record<BatteryLevel, string> = {
  high: mdiBattery,
  medium: mdiBattery50,
  low: mdiBattery20,
  critical: mdiBatteryAlertVariantOutline,
  unknown: mdiBatteryUnknown,
};

export const DEFAULT_STATE_COLORS: Record<DetectorState, string> = {
  ok: "var(--success-color, #43a047)",
  alarm: "var(--error-color, #db4437)",
  co_alarm: "var(--error-color, #db4437)",
  muted: "var(--warning-color, #ffa600)",
  fault: "var(--deep-orange-color, #ff6f22)",
  offline: "var(--disabled-color, #9e9e9e)",
  unknown: "var(--disabled-color, #9e9e9e)",
};

/** Color of the signal bars by bar count (index 0 = unknown). */
export const SIGNAL_COLORS: readonly string[] = [
  "var(--disabled-color, #9e9e9e)",
  "var(--error-color, #db4437)",
  "var(--warning-color, #ffa600)",
  "var(--success-color, #43a047)",
  "var(--success-color, #43a047)",
];

export const LED_COLORS = {
  on: "var(--amber-color, #ffc107)",
  off: "var(--disabled-color, #9e9e9e)",
} as const;

export const DEFAULT_BATTERY_COLORS: Record<BatteryLevel, string> = {
  high: "var(--success-color, #43a047)",
  medium: "var(--success-color, #43a047)",
  low: "var(--warning-color, #ffa600)",
  critical: "var(--error-color, #db4437)",
  unknown: "var(--disabled-color, #9e9e9e)",
};

/** Color names offered by Home Assistant's `ui_color` selector; they map to theme variables. */
const THEME_COLORS: Record<string, true> = Object.fromEntries(
  [
    "primary", "accent", "red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue", "cyan",
    "teal", "green", "light-green", "lime", "yellow", "amber", "orange", "deep-orange", "brown",
    "light-grey", "grey", "dark-grey", "blue-grey", "black", "white", "disabled", "success", "warning",
    "error", "info",
  ].map((name) => [name, true]),
);

/** Accepts a theme color name (`red`, `deep-orange`, …) or any CSS color (`#ff0000`, `rgb(…)`, `var(--x)`). */
export function resolveColor(value: string | undefined, fallback: string): string {
  if (!value || value === "state" || value === "none") return fallback;
  return THEME_COLORS[value] ? `var(--${value}-color)` : value;
}

export { mdiVolumeOff };

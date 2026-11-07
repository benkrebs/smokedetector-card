import type { BatteryLevel, CardConfig, DetectorState, DetectorView, HomeAssistant, ResolvedDetector } from "./types";

export const DEFAULT_CO_THRESHOLD = 50;
export const DEFAULT_BATTERY_LOW = 35;
export const DEFAULT_BATTERY_CRITICAL = 10;

const UNAVAILABLE: Record<string, true> = { unavailable: true, unknown: true, "": true };

function numericState(hass: HomeAssistant, entityId?: string): number | undefined {
  const raw = entityId ? hass.states[entityId]?.state : undefined;
  if (raw === undefined || UNAVAILABLE[raw]) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

export function detectorState(hass: HomeAssistant, d: ResolvedDetector, config: CardConfig): DetectorState {
  const stateOf = (entityId?: string) => (entityId ? hass.states[entityId]?.state : undefined);
  const alarm = stateOf(d.alarmEntity);

  if (alarm === "on") {
    if (stateOf(d.muteStateEntity) === "on") return "muted";
    const coPpm = numericState(hass, d.coEntity);
    const coThreshold = config.co_threshold ?? DEFAULT_CO_THRESHOLD;
    const alarmClass = d.alarmEntity ? hass.states[d.alarmEntity]?.attributes.device_class : undefined;
    if (alarmClass === "carbon_monoxide" || (coPpm !== undefined && coPpm >= coThreshold)) return "co_alarm";
    return "alarm";
  }
  if (alarm === undefined || alarm === "unavailable" || stateOf(d.connectivityEntity) === "off") return "offline";
  const status = stateOf(d.statusEntity);
  if (stateOf(d.lifeEndEntity) === "on" || status === "malfunction" || status === "end_of_life") return "fault";
  if (alarm === "off") return "ok";
  return "unknown";
}

export function batteryInfo(
  hass: HomeAssistant,
  d: ResolvedDetector,
  config: CardConfig,
): { level: BatteryLevel; percent?: number } {
  const low = config.battery_low ?? DEFAULT_BATTERY_LOW;
  const critical = config.battery_critical ?? DEFAULT_BATTERY_CRITICAL;
  const statusLow = d.statusEntity ? hass.states[d.statusEntity]?.state === "low_battery" : false;
  const battery = d.batteryEntity ? hass.states[d.batteryEntity] : undefined;

  let level: BatteryLevel = "unknown";
  let percent: number | undefined;
  if (battery && d.batteryEntity?.startsWith("binary_sensor.")) {
    if (battery.state === "on") level = "low";
    else if (battery.state === "off") level = "high";
  } else {
    percent = numericState(hass, d.batteryEntity);
    if (percent !== undefined) {
      level = percent < critical ? "critical" : percent < low ? "low" : percent < 67 ? "medium" : "high";
    }
  }
  if (statusLow && (level === "high" || level === "medium" || level === "unknown")) level = "low";
  return { level, percent };
}

export function canMute(hass: HomeAssistant, d: ResolvedDetector): boolean {
  if (d.muteAction?.action) return true;
  if (!d.muteEntity) return false;
  const state = hass.states[d.muteEntity]?.state;
  return state !== undefined && state !== "unavailable";
}

export function buildView(hass: HomeAssistant, d: ResolvedDetector, config: CardConfig): DetectorView {
  const battery = batteryInfo(hass, d, config);
  return {
    detector: d,
    state: detectorState(hass, d, config),
    battery: battery.level,
    batteryPercent: battery.percent,
    coPpm: numericState(hass, d.coEntity),
    canMute: canMute(hass, d),
  };
}

export const isAlarming = (state: DetectorState): boolean => state === "alarm" || state === "co_alarm";

const STATE_RANK: Record<DetectorState, number> = {
  alarm: 0,
  co_alarm: 0,
  muted: 1,
  fault: 2,
  offline: 3,
  unknown: 4,
  ok: 5,
};

export function sortViews(views: DetectorView[], config: CardConfig): DetectorView[] {
  const mode = config.sort ?? "alarm_first";
  if (mode === "config") return views;
  const indexed = views.map((v, i) => ({ v, i }));
  indexed.sort((a, b) => {
    if (mode === "alarm_first") {
      const diff = STATE_RANK[a.v.state] - STATE_RANK[b.v.state];
      // Only alarms and muted alarms are pulled to the top, the rest keeps the configured order.
      if (diff !== 0 && (STATE_RANK[a.v.state] <= 1 || STATE_RANK[b.v.state] <= 1)) return diff;
      return a.i - b.i;
    }
    return a.v.detector.name.localeCompare(b.v.detector.name);
  });
  return indexed.map(({ v }) => v);
}

/** Action used to "press" a mute entity, depending on its domain. */
export function muteServiceFor(entityId: string): { domain: string; service: string } {
  const domain = entityId.split(".", 1)[0];
  switch (domain) {
    case "button":
    case "input_button":
      return { domain, service: "press" };
    case "script":
    case "scene":
    case "switch":
    case "input_boolean":
      return { domain, service: "turn_on" };
    case "automation":
      return { domain, service: "trigger" };
    default:
      return { domain: "homeassistant", service: "turn_on" };
  }
}

/** The `{action, data, target}` triple that mutes one detector, or undefined. */
export function muteCall(
  d: ResolvedDetector,
): { action: string; data?: Record<string, unknown>; target?: Record<string, unknown> } | undefined {
  if (d.muteAction?.action) return { action: d.muteAction.action, data: d.muteAction.data, target: d.muteAction.target };
  if (!d.muteEntity) return undefined;
  const { domain, service } = muteServiceFor(d.muteEntity);
  return { action: `${domain}.${service}`, target: { entity_id: d.muteEntity } };
}

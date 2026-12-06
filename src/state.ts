import { isXsenseMqttEntity } from "./discovery";
import type {
  BatteryLevel,
  CardConfig,
  DetectorState,
  DetectorView,
  FireDrill,
  HomeAssistant,
  ResolvedDetector,
  SignalBars,
} from "./types";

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
  const coAlarm = stateOf(d.coAlarmEntity) === "on";

  if (alarm === "on" || coAlarm) {
    if (stateOf(d.muteStateEntity) === "on") return "muted";
    if (coAlarm) return "co_alarm";
    const coPpm = numericState(hass, d.coEntity);
    const coThreshold = config.co_threshold ?? DEFAULT_CO_THRESHOLD;
    const alarmClass = d.alarmEntity ? hass.states[d.alarmEntity]?.attributes.device_class : undefined;
    if (alarmClass === "carbon_monoxide" || (coPpm !== undefined && coPpm >= coThreshold)) return "co_alarm";
    return "alarm";
  }
  if (alarm === undefined || alarm === "unavailable" || stateOf(d.connectivityEntity) === "off") return "offline";
  const status = stateOf(d.statusEntity);
  const faultReported = d.faultEntities?.some((id) => stateOf(id) === "on") ?? false;
  if (stateOf(d.lifeEndEntity) === "on" || faultReported || status === "malfunction" || status === "end_of_life") {
    return "fault";
  }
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

const RF_LEVEL_BARS: Record<string, SignalBars> = { good: 4, moderate: 3, weak: 2, no_signal: 1 };

/** Signal quality as 1–4 bars (0 = unknown). Understands X-Sense `rf_level`, dBm, `%` and 0–3 levels. */
export function signalBars(hass: HomeAssistant, entityId?: string): SignalBars | undefined {
  if (!entityId) return undefined;
  const entity = hass.states[entityId];
  if (!entity) return 0;
  const enumBars = RF_LEVEL_BARS[entity.state];
  if (enumBars) return enumBars;
  const value = numericState(hass, entityId);
  if (value === undefined) return 0;
  const unit = entity.attributes.unit_of_measurement;
  const bars = (thresholds: [number, number, number]): SignalBars =>
    value >= thresholds[0] ? 4 : value >= thresholds[1] ? 3 : value >= thresholds[2] ? 2 : 1;
  if (unit === "dBm" || unit === "dB" || value < 0) return bars([-55, -67, -80]);
  if (unit === "%") return bars([75, 50, 25]);
  return bars([3, 2, 1]);
}

export function ledState(hass: HomeAssistant, d: ResolvedDetector): DetectorView["led"] {
  if (!d.ledEntity) return undefined;
  const state = hass.states[d.ledEntity]?.state;
  return state === "on" || state === "off" ? state : "unavailable";
}

const isUsable = (hass: HomeAssistant, entityId?: string): boolean => {
  const state = entityId ? hass.states[entityId]?.state : undefined;
  return state !== undefined && state !== "unavailable";
};

export function canMute(hass: HomeAssistant, d: ResolvedDetector): boolean {
  if (d.muteAction?.action) return true;
  return isUsable(hass, d.muteEntity);
}

/**
 * Whether the mute button of this detector is only enabled during an alarm. `true` / `false` apply to every
 * detector. Unset, it applies only to X-Sense MQTT mute buttons, which stay available all the time; the
 * cloud integration and other devices keep the original behavior.
 */
export function muteOnlyWhenAlarming(hass: HomeAssistant, d: ResolvedDetector, config: CardConfig): boolean {
  if (config.mute_only_when_alarming !== undefined) return config.mute_only_when_alarming;
  return !d.muteAction?.action && isXsenseMqttEntity(hass, d.muteEntity);
}

export function buildView(hass: HomeAssistant, d: ResolvedDetector, config: CardConfig): DetectorView {
  const battery = batteryInfo(hass, d, config);
  const state = detectorState(hass, d, config);
  const bars = signalBars(hass, d.signalEntity);
  const muteable = canMute(hass, d);
  return {
    detector: d,
    state,
    battery: battery.level,
    batteryPercent: battery.percent,
    coPpm: numericState(hass, d.coEntity),
    signalBars: state === "offline" && bars !== undefined ? 0 : bars,
    led: ledState(hass, d),
    canMute: muteable,
    muteEnabled: muteable && (!muteOnlyWhenAlarming(hass, d, config) || isAlarming(state)),
    canTest: isUsable(hass, d.testEntity),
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

/** Action used to start one entity (self-test / fire drill button, siren or script). */
export function pressCall(entityId: string): { action: string; target: { entity_id: string } } {
  const domain = entityId.split(".", 1)[0];
  const service = domain === "button" || domain === "input_button" ? "press" : "turn_on";
  return { action: `${domain}.${service}`, target: { entity_id: entityId } };
}

/**
 * The calls that start a fire drill: first the duration (when configured and the base station has a
 * duration `select`), then the drill itself.
 */
export function fireDrillCalls(
  drill: FireDrill,
  duration?: string,
): { action: string; data?: Record<string, unknown>; target: { entity_id: string } }[] {
  const calls: { action: string; data?: Record<string, unknown>; target: { entity_id: string } }[] = [];
  if (duration && drill.durationEntity) {
    calls.push({ action: "select.select_option", data: { option: duration }, target: { entity_id: drill.durationEntity } });
  }
  calls.push(pressCall(drill.entity));
  return calls;
}

/** Fire drill sirens that are sounding right now (only MQTT sirens report this and can be stopped). */
export function runningDrills(hass: HomeAssistant, drills: FireDrill[]): FireDrill[] {
  return drills.filter((f) => f.entity.startsWith("siren.") && hass.states[f.entity]?.state === "on");
}

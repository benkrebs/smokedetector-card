import { shortenName } from "./names";
import type { CardConfig, DetectorConfig, HassEntityRegistryEntry, HomeAssistant, ResolvedDetector } from "./types";

const XSENSE_PLATFORM = "xsense";
const ALARM_DEVICE_CLASSES = ["smoke", "carbon_monoxide", "heat", "gas"];

const domainOf = (entityId: string): string => entityId.split(".", 1)[0];

function deviceClass(hass: HomeAssistant, entityId: string): string | undefined {
  return hass.states[entityId]?.attributes.device_class;
}

function entitiesOfDevice(hass: HomeAssistant, deviceId: string): HassEntityRegistryEntry[] {
  return Object.values(hass.entities ?? {}).filter((e) => e.device_id === deviceId);
}

type Matcher = (e: HassEntityRegistryEntry) => boolean;

/** Return the first entity that satisfies the earliest matcher (matchers are ordered by preference). */
function pick(entries: HassEntityRegistryEntry[], ...matchers: Matcher[]): string | undefined {
  for (const matcher of matchers) {
    const hit = entries.find(matcher);
    if (hit) return hit.entity_id;
  }
  return undefined;
}

/** Find the relevant entities of one device (X-Sense first, generic device classes as fallback). */
export function discoverDeviceEntities(hass: HomeAssistant, deviceId: string): Partial<ResolvedDetector> {
  const entries = entitiesOfDevice(hass, deviceId);
  const is = (domain: string) => (e: HassEntityRegistryEntry) => domainOf(e.entity_id) === domain;
  const tk = (domain: string, ...keys: string[]): Matcher => (e) =>
    is(domain)(e) && !!e.translation_key && keys.includes(e.translation_key);
  const dc = (domain: string, ...classes: string[]): Matcher => (e) =>
    is(domain)(e) && classes.includes(deviceClass(hass, e.entity_id) ?? "");
  const id = (domain: string, re: RegExp): Matcher => (e) => is(domain)(e) && re.test(e.entity_id);

  return {
    alarmEntity: pick(
      entries,
      tk("binary_sensor", "alarm_status"),
      dc("binary_sensor", "smoke"),
      dc("binary_sensor", "carbon_monoxide"),
      dc("binary_sensor", ...ALARM_DEVICE_CLASSES),
      tk("binary_sensor", "alarm_active"),
    ),
    muteEntity: pick(entries, tk("button", "mute"), id("button", /_(mute|stumm|silence|hush)$/)),
    muteStateEntity: pick(
      entries,
      tk("binary_sensor", "mute_status", "mute"),
      id("binary_sensor", /(silenced|stummgeschaltet|mute_status|_muted?$)/),
    ),
    batteryEntity: pick(entries, dc("sensor", "battery"), dc("binary_sensor", "battery")),
    statusEntity: pick(entries, tk("sensor", "device_status")),
    coEntity: pick(
      entries,
      tk("sensor", "co_reading"),
      (e) => dc("sensor", "carbon_monoxide")(e) && !/peak/i.test(`${e.translation_key ?? ""}${e.entity_id}`),
    ),
    connectivityEntity: pick(entries, tk("binary_sensor", "connected"), dc("binary_sensor", "connectivity")),
    lifeEndEntity: pick(entries, tk("binary_sensor", "is_life_end")),
    signalEntity: pick(
      entries,
      tk("sensor", "rf_level"),
      tk("sensor", "wifi_rssi_level"),
      tk("sensor", "wifi_rssi"),
      dc("sensor", "signal_strength"),
    ),
    ledEntity: pick(entries, tk("switch", "led_light"), id("switch", /_led(_light)?$/)),
  };
}

function deviceDisplayName(hass: HomeAssistant, deviceId?: string | null): string | undefined {
  if (!deviceId) return undefined;
  const device = hass.devices?.[deviceId];
  return device?.name_by_user || device?.name || undefined;
}

function areaName(hass: HomeAssistant, entityId?: string, deviceId?: string | null): string | undefined {
  const entityArea = entityId ? hass.entities?.[entityId]?.area_id : undefined;
  const areaId = entityArea || (deviceId ? hass.devices?.[deviceId]?.area_id : undefined);
  return areaId ? hass.areas?.[areaId]?.name : undefined;
}

/** Auto-discovery: every X-Sense smoke / CO / heat alarm, or – without X-Sense – every smoke / CO binary sensor. */
export function autoDiscover(hass: HomeAssistant): DetectorConfig[] {
  const entries = Object.values(hass.entities ?? {});
  const xsenseDevices = new Set<string>();
  for (const e of entries) {
    if (e.platform !== XSENSE_PLATFORM || !e.device_id) continue;
    if (domainOf(e.entity_id) !== "binary_sensor" || e.translation_key !== "alarm_status") continue;
    const model = hass.devices?.[e.device_id]?.model ?? "";
    if (/^SBS/i.test(model)) continue; // base station
    const siblings = entitiesOfDevice(hass, e.device_id);
    const isDetector = siblings.some(
      (s) =>
        s.translation_key === "device_status" ||
        s.translation_key === "is_life_end" ||
        (domainOf(s.entity_id) === "button" && s.translation_key === "mute") ||
        ALARM_DEVICE_CLASSES.includes(deviceClass(hass, s.entity_id) ?? ""),
    );
    if (isDetector) xsenseDevices.add(e.device_id);
  }
  if (xsenseDevices.size) return [...xsenseDevices].map((device_id) => ({ device_id }));

  const result: DetectorConfig[] = [];
  const seenDevices = new Set<string>();
  for (const state of Object.values(hass.states ?? {})) {
    if (domainOf(state.entity_id) !== "binary_sensor") continue;
    if (!["smoke", "carbon_monoxide"].includes(state.attributes.device_class ?? "")) continue;
    const deviceId = hass.entities?.[state.entity_id]?.device_id;
    if (deviceId) {
      if (seenDevices.has(deviceId)) continue;
      seenDevices.add(deviceId);
      result.push({ device_id: deviceId });
    } else {
      result.push({ alarm_entity: state.entity_id });
    }
  }
  return result;
}

function normalize(entry: DetectorConfig | string, hass: HomeAssistant): DetectorConfig {
  if (typeof entry !== "string") return entry;
  if (entry.includes(".")) return { alarm_entity: entry };
  return hass.devices?.[entry] ? { device_id: entry } : { alarm_entity: entry };
}

/** Turn the card configuration into a list of detectors with concrete entity ids. */
export function resolveDetectors(hass: HomeAssistant, config: CardConfig): ResolvedDetector[] {
  let entries: DetectorConfig[] = [
    ...(config.devices ?? []).map((device_id) => ({ device_id })),
    ...(config.detectors ?? []).map((d) => normalize(d, hass)),
  ];
  const auto = entries.length === 0;
  if (auto) entries = autoDiscover(hass);

  const shorten = config.shorten_names !== false;
  /** Full (unshortened) name per detector key, only for names that were shortened. */
  const fullNames = new Map<string, string>();

  const seen = new Set<string>();
  const detectors: ResolvedDetector[] = [];
  for (const entry of entries) {
    const deviceId = entry.device_id ?? (entry.alarm_entity ? hass.entities?.[entry.alarm_entity]?.device_id : undefined) ?? undefined;
    const found = deviceId ? discoverDeviceEntities(hass, deviceId) : {};
    const alarmEntity = entry.alarm_entity ?? found.alarmEntity;
    const key = deviceId ?? alarmEntity ?? "";
    if (!key) continue;
    // A device listed in `devices` and again in `detectors` is shown once, with the detailed YAML winning.
    if (seen.has(key)) {
      const idx = detectors.findIndex((d) => d.key === key);
      if (idx >= 0) detectors.splice(idx, 1);
    }
    seen.add(key);

    const deviceName = deviceDisplayName(hass, deviceId);
    const friendly = alarmEntity ? hass.states[alarmEntity]?.attributes.friendly_name : undefined;
    let name = entry.name;
    if (!name) {
      const full = areaName(hass, alarmEntity, deviceId) || deviceName || friendly || alarmEntity || key;
      name = shorten ? shortenName(full, config.name_strip_words ?? []) : full;
      if (name !== full) fullNames.set(key, full);
      else fullNames.delete(key);
    }
    detectors.push({
      key,
      name,
      deviceName,
      alarmEntity,
      muteEntity: entry.mute_entity ?? found.muteEntity,
      muteStateEntity: entry.mute_state_entity ?? found.muteStateEntity,
      batteryEntity: entry.battery_entity ?? found.batteryEntity,
      statusEntity: entry.status_entity ?? found.statusEntity,
      coEntity: entry.co_entity ?? found.coEntity,
      connectivityEntity: entry.connectivity_entity ?? found.connectivityEntity,
      lifeEndEntity: entry.life_end_entity ?? found.lifeEndEntity,
      signalEntity: entry.signal_entity ?? found.signalEntity,
      ledEntity: entry.led_entity ?? found.ledEntity,
      muteAction: entry.mute_action,
    });
  }
  // Shortening must not make two detectors look the same: keep the full name for those.
  if (fullNames.size) {
    const count = new Map<string, number>();
    for (const det of detectors) count.set(det.name, (count.get(det.name) ?? 0) + 1);
    for (const det of detectors) {
      const full = fullNames.get(det.key);
      if (full && (count.get(det.name) ?? 0) > 1) det.name = full;
    }
  }
  if (auto) detectors.sort((a, b) => a.name.localeCompare(b.name));
  return detectors;
}

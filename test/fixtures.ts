import type { HassEntityRegistryEntry, HassEntityState, HomeAssistant } from "../src/types";

interface EntitySpec {
  id: string;
  state: string;
  tk?: string | null;
  dc?: string;
  unit?: string;
}

/** Builds a fake `hass` that looks like the X-Sense integration (Jarnsen/ha-xsense-component_test). */
export function xsenseHass(overrides: Record<string, string> = {}): HomeAssistant {
  const states: Record<string, HassEntityState> = {};
  const entities: Record<string, HassEntityRegistryEntry> = {};
  const add = (device: string, specs: EntitySpec[], platform = "xsense") => {
    for (const s of specs) {
      states[s.id] = {
        entity_id: s.id,
        state: overrides[s.id] ?? s.state,
        attributes: { friendly_name: s.id, device_class: s.dc, unit_of_measurement: s.unit },
      };
      entities[s.id] = { entity_id: s.id, device_id: device, platform, translation_key: s.tk ?? null };
    }
  };
  const smoke = (slug: string): EntitySpec[] => [
    { id: `binary_sensor.${slug}_alarm_status`, state: "off", tk: "alarm_status", dc: "smoke" },
    { id: `binary_sensor.${slug}_device_silenced`, state: "off", tk: "mute_status" },
    { id: `binary_sensor.${slug}_end_of_life`, state: "off", tk: "is_life_end", dc: "problem" },
    { id: `sensor.${slug}_battery`, state: "100", dc: "battery", unit: "%" },
    { id: `sensor.${slug}_device_status`, state: "normal", tk: "device_status", dc: "enum" },
    { id: `button.${slug}_mute`, state: "unknown", tk: "mute" },
    { id: `button.${slug}_device_test`, state: "unknown", tk: "test" },
    { id: `sensor.${slug}_rf_level`, state: "good", tk: "rf_level", dc: "enum" },
    { id: `switch.${slug}_led_light`, state: "on", tk: "led_light" },
  ];

  add("dev_kitchen", smoke("kuche"));
  add("dev_hall", [
    ...smoke("flur").map((s) => (s.tk === "alarm_status" ? { ...s, dc: undefined } : s)),
    { id: "sensor.flur_co", state: "0", tk: "co_reading", dc: "carbon_monoxide", unit: "ppm" },
    { id: "sensor.flur_peak_co", state: "0", tk: "peak_co_level", dc: "carbon_monoxide", unit: "ppm" },
  ]);
  add("dev_base", [
    { id: "binary_sensor.basis_alarm_status", state: "off", tk: "alarm_status" },
    { id: "sensor.basis_wifi_rssi", state: "-50", tk: "wifi_rssi" },
    { id: "button.basis_fire_drill", state: "unknown", tk: "fire_drill" },
  ]);
  add("dev_living", smoke("wohnzimmer"));
  add("dev_other", [{ id: "light.lamp", state: "on" }], "hue");

  return {
    states,
    entities,
    devices: {
      dev_kitchen: { id: "dev_kitchen", name: "Rauchmelder Küche", area_id: "kitchen", model: "XS01-M" },
      dev_hall: { id: "dev_hall", name: "CO Melder Flur", name_by_user: "Flurmelder", area_id: "hall", model: "XP0A-MR" },
      dev_base: { id: "dev_base", name: "Basis", model: "SBS50" },
      dev_living: { id: "dev_living", name: "Rauchmelder Wohnzimmer", model: "XS0B-MR" },
      dev_other: { id: "dev_other", name: "Lamp" },
    },
    areas: {
      kitchen: { area_id: "kitchen", name: "Küche" },
      hall: { area_id: "hall", name: "Flur" },
    },
    services: { notify: { mobile_app_iphone: {} } },
    language: "de",
    user: { is_admin: true },
    callService: async () => undefined,
    callApi: async () => undefined as never,
  };
}

/**
 * Builds a fake `hass` for an X-Sense SBS50 base station that publishes its detectors through local MQTT
 * discovery (firmware 1.8.x). Entity ids follow the discovery object ids `SBS50<station>_<detector>_<key>`.
 */
export function mqttHass(overrides: Record<string, string> = {}): HomeAssistant {
  const hass = xsenseHass();
  const states: Record<string, HassEntityState> = {};
  const entities: Record<string, HassEntityRegistryEntry> = {};
  const add = (device: string, specs: EntitySpec[]) => {
    for (const s of specs) {
      states[s.id] = {
        entity_id: s.id,
        state: overrides[s.id] ?? s.state,
        attributes: { friendly_name: s.id, device_class: s.dc, unit_of_measurement: s.unit },
      };
      entities[s.id] = { entity_id: s.id, device_id: device, platform: "mqtt", translation_key: null };
    }
  };
  const detector = (node: string, extra: EntitySpec[] = []): EntitySpec[] => [
    { id: `binary_sensor.${node}_smokealarm`, state: "off", dc: "smoke" },
    { id: `binary_sensor.${node}_xsense_muted`, state: "off" },
    { id: `binary_sensor.${node}_battery`, state: "off", dc: "battery" },
    { id: `binary_sensor.${node}_smokefault`, state: "off", dc: "problem" },
    { id: `binary_sensor.${node}_lifeend`, state: "off", dc: "problem" },
    { id: `binary_sensor.${node}_online`, state: "on", dc: "connectivity" },
    { id: `button.${node}_self_test`, state: "unknown" },
    { id: `button.${node}_mute`, state: "unknown" },
    ...extra,
  ];
  add("mqtt_kitchen", detector("sbs50aaaa0001_11110001"));
  add(
    "mqtt_hall",
    detector("sbs50aaaa0001_11110002", [
      { id: "binary_sensor.sbs50aaaa0001_11110002_coalarm", state: "off", dc: "carbon_monoxide" },
      { id: "binary_sensor.sbs50aaaa0001_11110002_cofault", state: "off", dc: "problem" },
      { id: "sensor.sbs50aaaa0001_11110002_co_ppm", state: "0", dc: "carbon_monoxide", unit: "ppm" },
    ]),
  );
  add("mqtt_base", [
    { id: "siren.sbs50aaaa0001_xsense_fire_drill", state: "off" },
    { id: "select.sbs50aaaa0001_fire_drill_duration", state: "10s" },
    { id: "sensor.sbs50aaaa0001_wifi_rssi", state: "-60", dc: "signal_strength", unit: "dBm" },
  ]);
  return {
    ...hass,
    states,
    entities,
    devices: {
      mqtt_kitchen: { id: "mqtt_kitchen", name: "Rauchmelder Küche", area_id: "kitchen", model: "XS01-M", manufacturer: "X-Sense" },
      mqtt_hall: { id: "mqtt_hall", name: "Kombimelder Flur", area_id: "hall", model: "SC07-MR", manufacturer: "X-Sense" },
      mqtt_base: { id: "mqtt_base", name: "SBS50", model: "SBS50", manufacturer: "X-Sense" },
    },
  };
}

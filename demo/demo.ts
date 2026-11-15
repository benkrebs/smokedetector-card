/** Standalone preview with a fake X-Sense `hass` (used for development and README screenshots). */
import "../src/smokedetector-card";
import { xsenseHass } from "../test/fixtures";
import type { CardConfig, HomeAssistant } from "../src/types";

customElements.define(
  "ha-card",
  class extends HTMLElement {
    connectedCallback() {
      this.style.display = "block";
    }
  },
);

interface DemoCard extends HTMLElement {
  hass: HomeAssistant;
  setConfig(config: CardConfig): void;
}

function mount(container: string, overrides: Record<string, string>, config: Partial<CardConfig> = {}) {
  const hass = xsenseHass(overrides);
  hass.user = { is_admin: false };
  hass.callService = async (domain, service, _data, target) => console.info("callService", domain, service, target);
  // Show the X-Sense base devices with readable areas.
  hass.devices.dev_living.area_id = "living";
  hass.areas.living = { area_id: "living", name: "Wohnzimmer" };
  const card = document.createElement("smokedetector-card") as DemoCard;
  card.setConfig({ type: "custom:smokedetector-card", ...config });
  card.hass = hass;
  document.querySelector(container)!.append(card);
}

mount("#ok", {
  "sensor.flur_co": "0",
  "sensor.wohnzimmer_battery": "67",
  "sensor.flur_rf_level": "moderate",
  "sensor.wohnzimmer_rf_level": "weak",
  "switch.wohnzimmer_led_light": "off",
});
mount("#alarm", {
  "binary_sensor.kuche_alarm_status": "on",
  "sensor.wohnzimmer_battery": "33",
  "sensor.flur_co": "2",
});
mount("#dark-ok", { "sensor.flur_co": "0", "binary_sensor.wohnzimmer_alarm_status": "unavailable" });
mount("#dark-alarm", {
  "binary_sensor.flur_alarm_status": "on",
  "sensor.flur_co": "180",
  "binary_sensor.kuche_alarm_status": "on",
  "binary_sensor.kuche_device_silenced": "on",
});

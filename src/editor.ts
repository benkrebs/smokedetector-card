import type { BatteryLevel, CardConfig, DetectorState } from "./types";

type Schema = Record<string, unknown>;

const LABELS: Record<"de" | "en", Record<string, string>> = {
  de: {
    title: "Titel",
    devices: "Rauchmelder (leer = automatisch alle erkennen)",
    display: "Darstellung",
    show_header: "Kopfzeile anzeigen",
    show_mute_all: "Taste „Alle stummschalten“",
    show_battery: "Batterie-Icon anzeigen",
    show_battery_level: "Batterie in % anzeigen",
    show_signal: "Signalstärke anzeigen",
    show_led: "LED-Schalter anzeigen",
    mute_all_mode: "„Alle stummschalten“ betrifft",
    sort: "Sortierung",
    co_threshold: "CO-Schwelle für CO-Alarm",
    colors: "Farben – Zustand",
    battery_colors: "Farben – Batterie",
    notifications: "Kritische Benachrichtigungen",
    targets: "Benachrichtigungsziele (z. B. notify.mobile_app_mein_handy)",
    critical: "Als kritische Benachrichtigung senden (umgeht Stumm/Fokus)",
    mute_action: "Taste „Alle stummschalten“ in der Benachrichtigung",
    notify_clear: "Entwarnung senden, wenn alle Melder ruhig sind",
    url: "Beim Antippen öffnen (z. B. /lovelace/sicherheit)",
    automation_id: "ID der erzeugten Automation",
    n_title: "Titel (Jinja, Variablen: location, is_co)",
    n_message: "Text (Jinja, Variablen: location, is_co)",
    ok: "Bereit",
    alarm: "Rauchalarm",
    co_alarm: "CO-Alarm",
    muted: "Stummgeschaltet",
    fault: "Störung",
    offline: "Nicht erreichbar",
    unknown: "Unbekannt",
    b_high: "Voll",
    b_medium: "Mittel",
    b_low: "Schwach",
    b_critical: "Leer / kritisch",
    b_unknown: "Unbekannt",
    mode_all: "Alle Melder",
    mode_alarming: "Nur auslösende Melder",
    sort_alarm_first: "Alarme zuerst",
    sort_config: "Wie konfiguriert",
    sort_name: "Nach Name",
    notifications_helper:
      "Benachrichtigungen werden von einer Automation in Home Assistant verschickt – auch wenn kein Dashboard offen ist. Nach dem Speichern zeigt die Karte (für Admins) eine Schaltfläche zum Anlegen/Aktualisieren der Automation.",
  },
  en: {
    title: "Title",
    devices: "Smoke detectors (empty = auto-discover all)",
    display: "Display",
    show_header: "Show header",
    show_mute_all: "“Mute all” button",
    show_battery: "Show battery icon",
    show_battery_level: "Show battery percentage",
    show_signal: "Show signal strength",
    show_led: "Show LED switch",
    mute_all_mode: "“Mute all” affects",
    sort: "Sort order",
    co_threshold: "CO threshold for CO alarm",
    colors: "Colors – state",
    battery_colors: "Colors – battery",
    notifications: "Critical notifications",
    targets: "Notify targets (e.g. notify.mobile_app_my_phone)",
    critical: "Send as critical notification (bypasses silent / focus)",
    mute_action: "“Mute all” button in the notification",
    notify_clear: "Send all-clear when every detector is quiet",
    url: "Open on tap (e.g. /lovelace/safety)",
    automation_id: "Id of the generated automation",
    n_title: "Title (Jinja, variables: location, is_co)",
    n_message: "Message (Jinja, variables: location, is_co)",
    ok: "Ready",
    alarm: "Smoke alarm",
    co_alarm: "CO alarm",
    muted: "Silenced",
    fault: "Fault",
    offline: "Unreachable",
    unknown: "Unknown",
    b_high: "Full",
    b_medium: "Medium",
    b_low: "Low",
    b_critical: "Empty / critical",
    b_unknown: "Unknown",
    mode_all: "All detectors",
    mode_alarming: "Only alarming detectors",
    sort_alarm_first: "Alarms first",
    sort_config: "As configured",
    sort_name: "By name",
    notifications_helper:
      "Notifications are sent by an automation in Home Assistant – even when no dashboard is open. After saving, the card shows admins a button to create/update that automation.",
  },
};

function labels(): Record<string, string> {
  const lang = (document.documentElement.lang || navigator.language || "en").slice(0, 2).toLowerCase();
  return lang === "de" ? LABELS.de : LABELS.en;
}

const STATES: DetectorState[] = ["ok", "alarm", "co_alarm", "muted", "fault", "offline", "unknown"];
const BATTERY: BatteryLevel[] = ["high", "medium", "low", "critical", "unknown"];

/** Schema for Home Assistant's built-in form editor (`getConfigForm`). */
export function configForm() {
  const l = labels();
  const colorGrid = (keys: string[], labelPrefix = ""): Schema => ({
    type: "grid",
    name: "",
    column_min_width: "140px",
    schema: keys.map((key) => ({ name: key, label: l[labelPrefix + key], selector: { ui_color: {} } })),
  });
  const schema: Schema[] = [
    { name: "title", selector: { text: {} } },
    {
      name: "devices",
      selector: {
        device: {
          multiple: true,
          entity: [
            { domain: "binary_sensor", device_class: ["smoke", "carbon_monoxide", "heat", "gas"] },
            { integration: "xsense", domain: "button" },
          ],
        },
      },
    },
    {
      type: "expandable",
      name: "",
      title: l.display,
      schema: [
        {
          type: "grid",
          name: "",
          schema: [
            { name: "show_header", selector: { boolean: {} }, default: true },
            { name: "show_mute_all", selector: { boolean: {} }, default: true },
            { name: "show_battery", selector: { boolean: {} }, default: true },
            { name: "show_battery_level", selector: { boolean: {} }, default: true },
            { name: "show_signal", selector: { boolean: {} }, default: true },
            { name: "show_led", selector: { boolean: {} }, default: true },
          ],
        },
        {
          name: "mute_all_mode",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "all", label: l.mode_all },
                { value: "alarming", label: l.mode_alarming },
              ],
            },
          },
        },
        {
          name: "sort",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "alarm_first", label: l.sort_alarm_first },
                { value: "config", label: l.sort_config },
                { value: "name", label: l.sort_name },
              ],
            },
          },
        },
        { name: "co_threshold", selector: { number: { min: 1, max: 1000, mode: "box", unit_of_measurement: "ppm" } } },
      ],
    },
    { type: "expandable", name: "colors", title: l.colors, schema: [colorGrid(STATES)] },
    { type: "expandable", name: "battery_colors", title: l.battery_colors, schema: [colorGrid(BATTERY, "b_")] },
    {
      type: "expandable",
      name: "notifications",
      title: l.notifications,
      schema: [
        { name: "targets", selector: { text: { multiple: true } } },
        {
          type: "grid",
          name: "",
          schema: [
            { name: "critical", selector: { boolean: {} }, default: true },
            { name: "mute_action", selector: { boolean: {} }, default: true },
            { name: "notify_clear", selector: { boolean: {} } },
          ],
        },
        { name: "url", selector: { text: {} } },
        { name: "automation_id", selector: { text: {} } },
        { name: "title", label: l.n_title, selector: { text: {} } },
        { name: "message", label: l.n_message, selector: { text: { multiline: true } } },
      ],
    },
  ];

  return {
    schema,
    computeLabel: (field: { name: string; label?: string }) => field.label ?? l[field.name],
    computeHelper: (field: { name: string }) => (field.name === "targets" ? l.notifications_helper : undefined),
    assertConfig: (config: CardConfig) => {
      if (config.notifications !== undefined && typeof config.notifications !== "object") {
        throw new Error("`notifications` must be an object.");
      }
    },
  };
}

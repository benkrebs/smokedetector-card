const de = {
  title: "Rauchmelder",
  state_ok: "Bereit",
  state_alarm: "ALARM – Rauch",
  state_co_alarm: "ALARM – Kohlenmonoxid",
  state_muted: "Alarm stummgeschaltet",
  state_fault: "Störung",
  state_offline: "Nicht erreichbar",
  state_unknown: "Unbekannt",
  battery: "Batterie",
  battery_unknown: "Batterie unbekannt",
  battery_low: "Batterie schwach",
  battery_critical: "Batterie leer – bitte tauschen",
  mute: "Stummschalten",
  mute_all: "Alle stummschalten",
  muting: "Wird stummgeschaltet …",
  muted_ok: "Stummschaltung gesendet",
  mute_failed: "Stummschalten fehlgeschlagen: {names}",
  self_test: "Selbsttest",
  self_test_confirm: "Erneut tippen, um den Selbsttest von {name} zu starten. Der Melder piept dabei laut.",
  self_test_started: "Selbsttest von {name} gestartet",
  self_test_all: "Alle Melder testen",
  self_test_all_confirm: "Erneut tippen, um den Selbsttest aller {count} Melder zu starten. Alle Melder piepen dabei laut.",
  self_test_all_started: "Selbsttest von {count} Meldern gestartet",
  self_test_failed: "Selbsttest fehlgeschlagen: {names}",
  fire_drill: "Alarmübung",
  fire_drill_confirm: "Erneut tippen, um die Alarmübung zu starten. Alle verbundenen Melder lösen dabei laut aus.",
  fire_drill_started: "Alarmübung gestartet",
  fire_drill_stop: "Stopp",
  fire_drill_stopped: "Alarmübung gestoppt",
  fire_drill_stop_hint: "Alarmübung stoppen (ungetestet)",
  tap_to_confirm: "Bestätigen",
  summary_ok: "Alle {count} Melder bereit",
  summary_alarm: "{count} Alarme aktiv!",
  summary_alarm_one: "1 Alarm aktiv!",
  summary_issues: "{count} Melder mit Hinweis",
  summary_issues_one: "1 Melder mit Hinweis",
  no_detectors: "Keine Rauchmelder gefunden. Wähle Geräte im Karteneditor oder konfiguriere `detectors` in YAML.",
  automation_missing: "Die Benachrichtigungs-Automation ist noch nicht angelegt.",
  automation_outdated: "Die Benachrichtigungs-Automation ist nicht mehr aktuell.",
  automation_ok: "Benachrichtigungs-Automation ist aktuell.",
  automation_create: "Anlegen",
  automation_update: "Aktualisieren",
  automation_saved: "Automation gespeichert",
  automation_error: "Automation konnte nicht gespeichert werden: {error}",
  // Automation texts (Jinja templates, rendered by Home Assistant)
  notify_title: "{{ '☠️ CO-ALARM' if is_co else '🔥 RAUCHALARM' }} – {{ location }}",
  notify_message:
    "{{ 'Kohlenmonoxid' if is_co else 'Rauch' }} erkannt: {{ location }}. Sofort prüfen und das Gebäude ggf. verlassen!",
  notify_clear_title: "✅ Entwarnung",
  notify_clear_message: "Alle Rauchmelder sind wieder ruhig.",
  automation_alias: "Rauchmelder – kritischer Alarm (Smokedetector Card)",
  automation_description:
    "Automatisch erzeugt von der Smokedetector Card. Änderungen werden beim nächsten Aktualisieren aus der Karte überschrieben.",
};

export type TranslationKey = keyof typeof de;

const en: Record<TranslationKey, string> = {
  title: "Smoke detectors",
  state_ok: "Ready",
  state_alarm: "ALARM – Smoke",
  state_co_alarm: "ALARM – Carbon monoxide",
  state_muted: "Alarm silenced",
  state_fault: "Fault",
  state_offline: "Unreachable",
  state_unknown: "Unknown",
  battery: "Battery",
  battery_unknown: "Battery unknown",
  battery_low: "Battery low",
  battery_critical: "Battery empty – replace now",
  mute: "Mute",
  mute_all: "Mute all",
  muting: "Muting …",
  muted_ok: "Mute command sent",
  mute_failed: "Mute failed: {names}",
  self_test: "Self-test",
  self_test_confirm: "Tap again to start the self-test of {name}. The detector will sound loudly.",
  self_test_started: "Self-test of {name} started",
  self_test_all: "Test all detectors",
  self_test_all_confirm: "Tap again to start the self-test of all {count} detectors. Every detector will sound loudly.",
  self_test_all_started: "Self-test of {count} detectors started",
  self_test_failed: "Self-test failed: {names}",
  fire_drill: "Fire drill",
  fire_drill_confirm: "Tap again to start the fire drill. All linked detectors will sound loudly.",
  fire_drill_started: "Fire drill started",
  fire_drill_stop: "Stop",
  fire_drill_stopped: "Fire drill stopped",
  fire_drill_stop_hint: "Stop fire drill (untested)",
  tap_to_confirm: "Confirm",
  summary_ok: "All {count} detectors ready",
  summary_alarm: "{count} alarms active!",
  summary_alarm_one: "1 alarm active!",
  summary_issues: "{count} detectors need attention",
  summary_issues_one: "1 detector needs attention",
  no_detectors: "No smoke detectors found. Pick devices in the card editor or configure `detectors` in YAML.",
  automation_missing: "The notification automation has not been created yet.",
  automation_outdated: "The notification automation is outdated.",
  automation_ok: "Notification automation is up to date.",
  automation_create: "Create",
  automation_update: "Update",
  automation_saved: "Automation saved",
  automation_error: "Could not save automation: {error}",
  notify_title: "{{ '☠️ CO ALARM' if is_co else '🔥 SMOKE ALARM' }} – {{ location }}",
  notify_message:
    "{{ 'Carbon monoxide' if is_co else 'Smoke' }} detected: {{ location }}. Check immediately and leave the building if necessary!",
  notify_clear_title: "✅ All clear",
  notify_clear_message: "All smoke detectors are quiet again.",
  automation_alias: "Smoke detectors – critical alarm (Smokedetector Card)",
  automation_description:
    "Generated by the Smokedetector Card. Manual changes are overwritten when you update it from the card.",
};

const translations: Record<string, Record<TranslationKey, string>> = { de, en };

export function localize(language: string | undefined, key: TranslationKey, vars?: Record<string, string | number>): string {
  const lang = (language ?? "en").split("-")[0].toLowerCase();
  let text = (translations[lang] ?? en)[key] ?? en[key];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

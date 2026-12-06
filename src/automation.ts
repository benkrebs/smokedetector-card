import { localize } from "./localize";
import { DEFAULT_CO_THRESHOLD, muteCall } from "./state";
import type { CardConfig, HomeAssistant, ResolvedDetector } from "./types";

export const DEFAULT_AUTOMATION_ID = "smokedetector_card";
const HASH_RE = /\[sdc:([0-9a-f]+)\]/;

export interface GeneratedAutomation {
  id: string;
  hash: string;
  config: Record<string, unknown>;
}

export type AutomationStatus = "ok" | "missing" | "outdated" | "error";

/** FNV-1a, enough to detect configuration drift. */
function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function normalizeTargets(targets: string[] | undefined): string[] {
  const out = new Set<string>();
  for (const raw of targets ?? []) {
    const target = String(raw).trim();
    if (target) out.add(target.includes(".") ? target : `notify.${target}`);
  }
  return [...out];
}

export function automationId(config: CardConfig): string {
  const raw = config.notifications?.automation_id || DEFAULT_AUTOMATION_ID;
  return raw.toLowerCase().replace(/[^a-z0-9_]+/g, "_");
}

/**
 * Build the Home Assistant automation that sends the (critical) alarm notifications.
 * Returns undefined when no notification targets or no alarm entities are configured.
 */
export function buildAutomation(
  detectors: ResolvedDetector[],
  config: CardConfig,
  language: string,
): GeneratedAutomation | undefined {
  const n = config.notifications ?? {};
  const targets = normalizeTargets(n.targets);
  const withAlarm = detectors.filter((d) => d.alarmEntity);
  if (!targets.length || !withAlarm.length) return undefined;

  const id = automationId(config);
  const t = (key: Parameters<typeof localize>[1]) => localize(language, key);
  const critical = n.critical !== false;
  const muteActionId = `SDC_MUTE_ALL_${id.toUpperCase()}`;
  const muteSteps = detectors.flatMap((d) => {
    const call = muteCall(d);
    return call ? [{ ...call, continue_on_error: true }] : [];
  });
  const offerMute = n.mute_action !== false && muteSteps.length > 0 && targets.some(isMobileApp);
  const alarmEntities = [
    ...new Set(withAlarm.flatMap((d) => [d.alarmEntity as string, ...(d.coAlarmEntity ? [d.coAlarmEntity] : [])])),
  ];
  const coAlarmEntities = withAlarm.flatMap((d) => (d.coAlarmEntity ? [d.coAlarmEntity] : []));
  const tag = `smokedetector_card_${id}`;

  const notify = (target: string, title: string, message: string, alarm: boolean) => {
    const data: Record<string, unknown> = { title, message };
    if (isMobileApp(target)) {
      const extra: Record<string, unknown> = { tag };
      if (alarm && critical) {
        // iOS: critical alert that bypasses mute / focus.
        extra.push = { sound: { name: "default", critical: 1, volume: 1.0 }, "interruption-level": "critical" };
        // Android: deliver immediately and play on the alarm stream (bypasses do-not-disturb).
        extra.ttl = 0;
        extra.priority = "high";
        extra.channel = "alarm_stream";
      }
      if (alarm && offerMute) extra.actions = [{ action: muteActionId, title: t("mute_all") }];
      if (n.url) {
        extra.url = n.url;
        extra.clickAction = n.url;
      }
      data.data = extra;
    }
    return { action: target, data, continue_on_error: true };
  };

  const alarmSequence: Record<string, unknown>[] = [
    {
      variables: {
        location: "{{ names.get(trigger.entity_id, state_attr(trigger.entity_id, 'friendly_name')) }}",
        is_co:
          "{% set c = co_sensors.get(trigger.entity_id) %}" +
          // Separate CO alarm sensors (X-Sense MQTT combos) only change the template when there are any,
          // so existing automations stay up to date.
          (coAlarmEntities.length ? "{{ trigger.entity_id in co_alarms or " : "{{ ") +
          "state_attr(trigger.entity_id, 'device_class') == 'carbon_monoxide' or " +
          "(c is not none and states(c) | float(0) >= co_threshold) }}",
      },
    },
    { parallel: targets.map((target) => notify(target, n.title || t("notify_title"), n.message || t("notify_message"), true)) },
  ];
  if (offerMute) {
    alarmSequence.push(
      {
        wait_for_trigger: [
          { trigger: "event", event_type: "mobile_app_notification_action", event_data: { action: muteActionId } },
        ],
        timeout: { minutes: 30 },
        continue_on_timeout: false,
      },
      { parallel: muteSteps },
    );
  }

  const triggers: Record<string, unknown>[] = [{ trigger: "state", entity_id: alarmEntities, to: "on", id: "alarm" }];
  const choose: Record<string, unknown>[] = [
    { conditions: [{ condition: "trigger", id: "alarm" }], sequence: alarmSequence },
  ];
  if (n.notify_clear) {
    triggers.push({ trigger: "state", entity_id: alarmEntities, from: "on", to: "off", id: "clear" });
    choose.push({
      conditions: [
        { condition: "trigger", id: "clear" },
        { condition: "template", value_template: "{{ alarm_entities | select('is_state', 'on') | list | count == 0 }}" },
      ],
      sequence: [
        { parallel: targets.map((target) => notify(target, t("notify_clear_title"), t("notify_clear_message"), false)) },
      ],
    });
  }

  const body: Record<string, unknown> = {
    alias: t("automation_alias"),
    mode: "parallel",
    max: 20,
    variables: {
      alarm_entities: alarmEntities,
      names: Object.fromEntries(
        withAlarm.flatMap((d) => [[d.alarmEntity, d.name], ...(d.coAlarmEntity ? [[d.coAlarmEntity, d.name]] : [])]),
      ),
      co_sensors: Object.fromEntries(withAlarm.filter((d) => d.coEntity).map((d) => [d.alarmEntity, d.coEntity])),
      co_threshold: config.co_threshold ?? DEFAULT_CO_THRESHOLD,
      ...(coAlarmEntities.length ? { co_alarms: coAlarmEntities } : {}),
    },
    triggers,
    conditions: [],
    actions: [{ choose }],
  };
  const hash = hashString(JSON.stringify(body));
  return {
    id,
    hash,
    config: { id, description: `${t("automation_description")} [sdc:${hash}]`, ...body },
  };
}

function isMobileApp(target: string): boolean {
  return target.startsWith("notify.mobile_app_");
}

export async function fetchAutomationStatus(hass: HomeAssistant, generated: GeneratedAutomation): Promise<AutomationStatus> {
  try {
    const existing = await hass.callApi<{ description?: string }>("GET", `config/automation/config/${generated.id}`);
    const match = HASH_RE.exec(existing?.description ?? "");
    return match?.[1] === generated.hash ? "ok" : "outdated";
  } catch (err) {
    return isNotFound(err) ? "missing" : "error";
  }
}

/** `hass.callApi` rejects with `{ error, status_code, body }` on HTTP errors. */
function isNotFound(err: unknown): boolean {
  if (err && typeof err === "object") {
    if ("status_code" in err && err.status_code === 404) return true;
    if ("error" in err && /not found|404/i.test(String(err.error))) return true;
  }
  return /not found|404/i.test(String(err));
}

export async function saveAutomation(hass: HomeAssistant, generated: GeneratedAutomation): Promise<void> {
  await hass.callApi("POST", `config/automation/config/${generated.id}`, generated.config);
}

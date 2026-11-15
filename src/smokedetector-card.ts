import { mdiCheck, mdiLedOn, mdiSync, mdiVolumeOff } from "@mdi/js";
import { html, LitElement, nothing, type PropertyValues, svg, type TemplateResult } from "lit";
import {
  type AutomationStatus,
  buildAutomation,
  fetchAutomationStatus,
  type GeneratedAutomation,
  saveAutomation,
} from "./automation";
import { resolveDetectors } from "./discovery";
import { configForm } from "./editor";
import { localize, type TranslationKey } from "./localize";
import { buildView, isAlarming, muteCall, sortViews } from "./state";
import { cardStyles } from "./styles";
import {
  BATTERY_ICONS,
  DEFAULT_BATTERY_COLORS,
  DEFAULT_STATE_COLORS,
  DEFAULT_STATE_ICONS,
  LED_COLORS,
  resolveColor,
  SIGNAL_COLORS,
} from "./theme";
import type { CardConfig, DetectorView, HomeAssistant, ResolvedDetector } from "./types";

declare const __VERSION__: string | undefined;
const VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "dev";
const CARD_TAG = "smokedetector-card";

type Feedback = "busy" | "done";

export class SmokedetectorCard extends LitElement {
  static override styles = cardStyles;
  static override properties = {
    hass: { attribute: false },
    preview: { type: Boolean },
    _config: { state: true },
    _feedback: { state: true },
    _automationStatus: { state: true },
    _automationBusy: { state: true },
  };

  hass?: HomeAssistant;
  preview = false;
  private _config?: CardConfig;
  private _feedback: Record<string, Feedback> = {};
  private _automationStatus?: AutomationStatus;
  private _automationBusy = false;

  private _detectors: ResolvedDetector[] = [];
  private _watched: string[] = [];
  private _resolvedFrom?: { entities: unknown; devices: unknown; areas: unknown; config: CardConfig };
  private _automation?: GeneratedAutomation;
  private _automationKey?: string;

  static getConfigForm() {
    return configForm();
  }

  static getStubConfig(): Partial<CardConfig> {
    return {};
  }

  setConfig(config: CardConfig): void {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    if (config.detectors !== undefined && !Array.isArray(config.detectors)) {
      throw new Error("`detectors` must be a list");
    }
    if (config.devices !== undefined && !Array.isArray(config.devices)) throw new Error("`devices` must be a list");
    this._config = config;
  }

  getCardSize(): number {
    return 1 + Math.max(this._detectors.length, 1);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  private _t(key: TranslationKey, vars?: Record<string, string | number>): string {
    return localize(this.hass?.language, key, vars);
  }

  /** Re-run discovery only when the registries or the configuration changed. */
  private _resolve(): void {
    const hass = this.hass;
    const config = this._config;
    if (!hass || !config) return;
    const from = this._resolvedFrom;
    if (
      from &&
      from.entities === hass.entities &&
      from.devices === hass.devices &&
      from.areas === hass.areas &&
      from.config === config
    ) {
      return;
    }
    this._resolvedFrom = { entities: hass.entities, devices: hass.devices, areas: hass.areas, config };
    this._detectors = resolveDetectors(hass, config);
    this._watched = this._detectors.flatMap((d) =>
      [
        d.alarmEntity,
        d.muteEntity,
        d.muteStateEntity,
        d.batteryEntity,
        d.statusEntity,
        d.coEntity,
        d.connectivityEntity,
        d.lifeEndEntity,
        d.signalEntity,
        d.ledEntity,
      ].filter((e): e is string => !!e),
    );
    this._automation = buildAutomation(this._detectors, config, hass.language);
    this._checkAutomation();
  }

  private async _checkAutomation(force = false): Promise<void> {
    const hass = this.hass;
    const generated = this._automation;
    if (!hass?.user?.is_admin || !generated) {
      this._automationStatus = undefined;
      this._automationKey = undefined;
      return;
    }
    const key = `${generated.id}:${generated.hash}`;
    if (!force && key === this._automationKey) return;
    this._automationKey = key;
    const status = await fetchAutomationStatus(hass, generated);
    if (this._automationKey === key) this._automationStatus = status;
  }

  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size > 1 || !changed.has("hass")) return true;
    const oldHass = changed.get("hass") as HomeAssistant | undefined;
    const hass = this.hass;
    if (!oldHass || !hass) return true;
    if (
      oldHass.entities !== hass.entities ||
      oldHass.devices !== hass.devices ||
      oldHass.areas !== hass.areas ||
      oldHass.language !== hass.language
    ) {
      return true;
    }
    return this._watched.some((id) => oldHass.states[id] !== hass.states[id]);
  }

  protected override willUpdate(): void {
    this._resolve();
  }

  private _fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private _moreInfo(entityId?: string): void {
    if (entityId) this._fire("hass-more-info", { entityId });
  }

  private _toast(message: string): void {
    this._fire("hass-notification", { message });
  }

  private _setFeedback(key: string, value?: Feedback): void {
    const next = { ...this._feedback };
    if (value) next[key] = value;
    else delete next[key];
    this._feedback = next;
  }

  private async _mute(d: ResolvedDetector, notifyOnError: boolean): Promise<void> {
    const call = muteCall(d);
    if (!call || !this.hass) throw new Error("no mute action");
    const [domain, service] = call.action.split(".", 2);
    await this.hass.callService(domain, service, call.data ?? {}, call.target, notifyOnError);
  }

  private _flashDone(key: string): void {
    this._setFeedback(key, "done");
    setTimeout(() => {
      if (this._feedback[key] === "done") this._setFeedback(key);
    }, 2000);
  }

  private async _muteOne(view: DetectorView): Promise<void> {
    const key = view.detector.key;
    this._setFeedback(key, "busy");
    try {
      await this._mute(view.detector, true);
      this._flashDone(key);
    } catch {
      this._setFeedback(key);
    }
  }

  private async _muteAll(views: DetectorView[]): Promise<void> {
    const muteable = views.filter((v) => v.canMute);
    const alarming = muteable.filter((v) => isAlarming(v.state) || v.state === "muted");
    const targets = this._config?.mute_all_mode === "alarming" && alarming.length ? alarming : muteable;
    if (!targets.length) return;

    this._setFeedback("__all__", "busy");
    const results = await Promise.allSettled(targets.map((v) => this._mute(v.detector, false)));
    // During an alarm, only report failures of the detectors that actually alarm.
    const relevant = new Set((alarming.length ? alarming : targets).map((v) => v.detector.key));
    const failed = targets.filter((v, i) => results[i].status === "rejected" && relevant.has(v.detector.key));
    if (failed.length) {
      this._setFeedback("__all__");
      this._toast(this._t("mute_failed", { names: failed.map((v) => v.detector.name).join(", ") }));
    } else {
      this._flashDone("__all__");
      this._toast(this._t("muted_ok"));
    }
  }

  private async _toggleLed(d: ResolvedDetector, current: "on" | "off"): Promise<void> {
    if (!this.hass || !d.ledEntity) return;
    const domain = d.ledEntity.split(".", 1)[0];
    const service = current === "on" ? "turn_off" : "turn_on";
    const key = `led:${d.key}`;
    this._setFeedback(key, "busy");
    try {
      await this.hass.callService(domain, service, {}, { entity_id: d.ledEntity }, true);
    } finally {
      this._setFeedback(key);
    }
  }

  private async _syncAutomation(): Promise<void> {
    if (!this.hass || !this._automation) return;
    this._automationBusy = true;
    try {
      await saveAutomation(this.hass, this._automation);
      this._toast(this._t("automation_saved"));
      await this._checkAutomation(true);
    } catch (err) {
      const message = err && typeof err === "object" && "message" in err ? String(err.message) : String(err);
      this._toast(this._t("automation_error", { error: message }));
    } finally {
      this._automationBusy = false;
    }
  }

  private _icon(custom: string | undefined, path: string): TemplateResult {
    if (custom?.includes(":")) return html`<ha-icon .icon=${custom}></ha-icon>`;
    return html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=${custom || path}></path></svg>`;
  }

  private _feedbackIcon(key: string, path: string): TemplateResult {
    const fb = this._feedback[key];
    return this._icon(undefined, fb === "busy" ? mdiSync : fb === "done" ? mdiCheck : path);
  }

  private _signalIcon(bars: number): TemplateResult {
    return html`<svg viewBox="0 0 24 24" aria-hidden="true">
      ${[0, 1, 2, 3].map((i) => {
        const height = 5 + i * 4.5;
        return svg`<rect class=${i < bars ? "on" : "off"} x=${2.5 + i * 5} y=${21 - height} width="4" height=${height} rx="1"></rect>`;
      })}
    </svg>`;
  }

  private _secondary(v: DetectorView): string {
    const parts = [this._t(`state_${v.state}` as TranslationKey)];
    if (v.state === "ok" && (v.battery === "low" || v.battery === "critical")) parts[0] = this._t(`battery_${v.battery}`);
    if (v.coPpm !== undefined) parts.push(`CO ${v.coPpm} ppm`);
    return parts.join(" · ");
  }

  private _renderRow(v: DetectorView): TemplateResult {
    const config = this._config!;
    const d = v.detector;
    const stateColor = resolveColor(config.colors?.[v.state], DEFAULT_STATE_COLORS[v.state]);
    const batteryColor = resolveColor(config.battery_colors?.[v.battery], DEFAULT_BATTERY_COLORS[v.battery]);
    const showBattery = config.show_battery !== false && (d.batteryEntity || d.statusEntity);
    const batteryTitle =
      v.batteryPercent !== undefined ? `${this._t("battery")}: ${v.batteryPercent} %` : this._t("battery_unknown");
    const classes = ["row", v.state, isAlarming(v.state) ? "alarming" : ""].join(" ");

    return html`
      <div class=${classes} style="--state-color: ${stateColor}">
        ${config.show_state_icon !== false
          ? html`<button class="state-icon" title=${d.deviceName ?? d.name} @click=${() => this._moreInfo(d.alarmEntity)}>
              ${this._icon(config.icons?.[v.state], DEFAULT_STATE_ICONS[v.state])}
            </button>`
          : nothing}
        <button class="info" title=${d.deviceName ?? d.name} @click=${() => this._moreInfo(d.alarmEntity)}>
          <div class="name">${d.name}</div>
          <div class="secondary">${this._secondary(v)}</div>
        </button>
        ${v.signalBars !== undefined && config.show_signal !== false
          ? html`<button
              class="signal"
              style="--signal-color: ${SIGNAL_COLORS[v.signalBars]}"
              aria-label="${v.signalBars}/4"
              @click=${() => this._moreInfo(d.signalEntity)}
            >
              ${this._signalIcon(v.signalBars)}
            </button>`
          : nothing}
        ${showBattery
          ? html`<button
              class="battery"
              style="--battery-color: ${batteryColor}"
              title=${batteryTitle}
              @click=${() => this._moreInfo(d.batteryEntity ?? d.statusEntity)}
            >
              ${this._icon(undefined, BATTERY_ICONS[v.battery])}
              ${config.show_battery_level !== false && v.batteryPercent !== undefined
                ? html`<span>${Math.round(v.batteryPercent)}%</span>`
                : nothing}
            </button>`
          : nothing}
        ${v.led !== undefined && config.show_led !== false
          ? html`<button
              class="led ${v.led}"
              style="--led-color: ${v.led === "on" ? LED_COLORS.on : LED_COLORS.off}"
              aria-label="LED"
              aria-pressed=${v.led === "on" ? "true" : "false"}
              ?disabled=${v.led === "unavailable" || this._feedback[`led:${d.key}`] === "busy"}
              @click=${() => v.led !== "unavailable" && this._toggleLed(d, v.led as "on" | "off")}
            >
              ${this._icon(undefined, mdiLedOn)}
            </button>`
          : nothing}
        ${config.show_mute !== false
          ? html`<button
              class="mute ${this._feedback[d.key] === "busy" ? "busy" : ""}"
              title=${this._t("mute")}
              aria-label="${this._t("mute")}: ${d.name}"
              ?disabled=${!v.canMute || this._feedback[d.key] === "busy"}
              @click=${() => this._muteOne(v)}
            >
              ${this._feedbackIcon(d.key, mdiVolumeOff)}
            </button>`
          : nothing}
      </div>
    `;
  }

  private _renderAutomation(): TemplateResult | typeof nothing {
    const status = this._automationStatus;
    if (!this._automation || !status || status === "error") return nothing;
    if (status === "ok") {
      return this.preview ? html`<div class="automation ok"><span>${this._t("automation_ok")}</span></div>` : nothing;
    }
    return html`
      <div class="automation">
        <span>${this._t(status === "missing" ? "automation_missing" : "automation_outdated")}</span>
        <button ?disabled=${this._automationBusy} @click=${this._syncAutomation}>
          ${this._t(status === "missing" ? "automation_create" : "automation_update")}
        </button>
      </div>
    `;
  }

  protected override render(): TemplateResult | typeof nothing {
    const config = this._config;
    const hass = this.hass;
    if (!config || !hass) return nothing;

    const views = sortViews(
      this._detectors.map((d) => buildView(hass, d, config)),
      config,
    );
    const alarmCount = views.filter((v) => isAlarming(v.state)).length;
    const issueCount = views.filter(
      (v) => !isAlarming(v.state) && (v.state !== "ok" || v.battery === "low" || v.battery === "critical"),
    ).length;
    const alarmColor = resolveColor(config.colors?.alarm, DEFAULT_STATE_COLORS.alarm);
    const summary = alarmCount
      ? { text: this._t(alarmCount === 1 ? "summary_alarm_one" : "summary_alarm", { count: alarmCount }), color: alarmColor }
      : issueCount
        ? { text: this._t(issueCount === 1 ? "summary_issues_one" : "summary_issues", { count: issueCount }), color: resolveColor(config.colors?.muted, DEFAULT_STATE_COLORS.muted) }
        : { text: this._t("summary_ok", { count: views.length }), color: resolveColor(config.colors?.ok, DEFAULT_STATE_COLORS.ok) };
    const showHeader = config.show_header !== false;
    const allBusy = this._feedback.__all__ === "busy";

    return html`
      <ha-card class=${showHeader ? "" : "header-hidden"} style="--alarm-color: ${alarmColor}">
        ${showHeader
          ? html`<div class="header">
              <div class="heading">
                <div class="title">${config.title ?? this._t("title")}</div>
                ${views.length ? html`<div class="summary" style="--summary-color: ${summary.color}">${summary.text}</div>` : nothing}
              </div>
              ${config.show_mute_all !== false
                ? html`<button
                    class="mute-all ${alarmCount ? "active" : ""} ${allBusy ? "busy" : ""}"
                    ?disabled=${allBusy || !views.some((v) => v.canMute)}
                    @click=${() => this._muteAll(views)}
                  >
                    ${this._feedbackIcon("__all__", mdiVolumeOff)}
                    <span>${this._t("mute_all")}</span>
                  </button>`
                : nothing}
            </div>`
          : nothing}
        ${this._renderAutomation()}
        <div class="list">
          ${views.length ? views.map((v) => this._renderRow(v)) : html`<div class="empty">${this._t("no_detectors")}</div>`}
        </div>
      </ha-card>
    `;
  }
}

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, SmokedetectorCard);
  const w = window as unknown as { customCards?: unknown[] };
  w.customCards = w.customCards || [];
  w.customCards.push({
    type: CARD_TAG,
    name: "Smokedetector Card",
    description: "Many smoke / CO detectors at a glance: location, state, battery, mute buttons and critical notifications.",
    preview: true,
    documentationURL: "https://github.com/benkrebs/smokedetector-card",
  });
  console.info(`%c SMOKEDETECTOR-CARD %c ${VERSION} `, "color:#fff;background:#db4437;font-weight:700", "color:#db4437");
}

import { css } from "lit";

export const cardStyles = css`
  :host {
    display: block;
  }
  ha-card {
    overflow: hidden;
  }
  svg {
    width: 24px;
    height: 24px;
    fill: currentColor;
    display: block;
  }
  ha-icon {
    --mdc-icon-size: 24px;
    display: flex;
  }
  button {
    font: inherit;
    border: none;
    background: none;
    color: inherit;
    cursor: pointer;
    padding: 0;
  }
  button:disabled {
    cursor: default;
    opacity: 0.4;
  }
  button:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }

  /* Header */
  .header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 16px 12px;
  }
  /* With the extra test / fire drill buttons the actions move below the title on narrow cards. */
  .header.has-extra-actions {
    flex-wrap: wrap;
  }
  .header.has-extra-actions .heading {
    flex-basis: 140px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    margin-inline-start: auto;
  }
  .heading {
    flex: 1;
    min-width: 0;
  }
  .title {
    font-size: var(--ha-font-size-xl, 20px);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: 1.2;
    color: var(--primary-text-color);
  }
  .summary {
    margin-top: 2px;
    font-size: var(--ha-font-size-s, 13px);
    color: var(--summary-color, var(--secondary-text-color));
    font-weight: var(--ha-font-weight-medium, 500);
  }
  .mute-all {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 16px;
    border-radius: 20px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.15));
    color: var(--primary-text-color);
    font-weight: var(--ha-font-weight-medium, 500);
    white-space: nowrap;
    transition: background-color 0.2s, color 0.2s, transform 0.1s;
  }
  .mute-all:active:not(:disabled),
  .header-action:active:not(:disabled) {
    transform: scale(0.97);
  }
  /* "Test all" / fire drill: icon-only until armed, then it shows "Confirm". */
  .header-action {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 40px;
    min-height: 40px;
    padding: 0 8px;
    border-radius: 20px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.15));
    color: var(--primary-text-color);
    font-weight: var(--ha-font-weight-medium, 500);
    white-space: nowrap;
    transition: background-color 0.2s, color 0.2s, transform 0.1s;
  }
  .header-action.confirm,
  .header-action.stop {
    padding: 0 16px;
  }
  .header-action.stop {
    background: var(--alarm-color);
    color: var(--text-primary-color, #fff);
    animation: pulse-shadow 1.4s infinite;
  }
  .header-action.confirm,
  .self-test.confirm {
    background: var(--warning-color, #ffa600);
    color: var(--text-primary-color, #fff);
  }
  .mute-all.active {
    background: var(--alarm-color);
    color: var(--text-primary-color, #fff);
    animation: pulse-shadow 1.4s infinite;
  }

  /* Automation hint */
  .automation {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0 16px 12px;
    padding: 8px 12px;
    border-radius: 12px;
    font-size: var(--ha-font-size-s, 13px);
    background: color-mix(in srgb, var(--warning-color, #ffa600) 15%, transparent);
    color: var(--primary-text-color);
  }
  .automation.ok {
    background: color-mix(in srgb, var(--success-color, #43a047) 12%, transparent);
  }
  .automation span {
    flex: 1;
  }
  .automation button {
    padding: 6px 12px;
    border-radius: 16px;
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    font-weight: var(--ha-font-weight-medium, 500);
  }

  /* Rows */
  .list {
    padding: 0 8px 8px;
  }
  .header-hidden .list {
    padding-top: 8px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    border-radius: 12px;
    transition: background-color 0.3s;
  }
  .row + .row {
    margin-top: 2px;
  }
  .row.alarming {
    background: color-mix(in srgb, var(--state-color) 14%, transparent);
    animation: pulse-bg 1.4s infinite;
  }
  .row.muted {
    background: color-mix(in srgb, var(--state-color) 10%, transparent);
  }
  .state-icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    color: var(--state-color);
    background: color-mix(in srgb, var(--state-color) 18%, transparent);
  }
  .row.alarming .state-icon {
    color: var(--text-primary-color, #fff);
    background: var(--state-color);
    animation: shake 0.9s infinite;
  }
  .info {
    flex: 1;
    min-width: 0;
    cursor: pointer;
    text-align: left;
  }
  .name {
    font-size: var(--ha-font-size-m, 14px);
    font-weight: var(--ha-font-weight-medium, 500);
    color: var(--primary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .secondary {
    font-size: var(--ha-font-size-s, 12px);
    color: var(--secondary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row.alarming .secondary,
  .row.fault .secondary {
    color: var(--state-color);
    font-weight: var(--ha-font-weight-bold, 600);
  }
  .battery {
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
    color: var(--battery-color);
    font-size: var(--ha-font-size-s, 12px);
    font-variant-numeric: tabular-nums;
  }
  .battery span {
    min-width: 32px;
    text-align: right;
    color: var(--secondary-text-color);
  }
  .battery svg {
    width: 20px;
    height: 20px;
  }
  .signal {
    flex: none;
    display: flex;
    align-items: center;
    color: var(--signal-color);
  }
  .signal svg {
    width: 20px;
    height: 20px;
  }
  .signal rect.off {
    opacity: 0.25;
  }
  .led {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    color: var(--led-color);
    transition: background-color 0.2s, color 0.2s;
  }
  .led svg {
    width: 22px;
    height: 22px;
  }
  .led.on svg {
    filter: drop-shadow(0 0 3px color-mix(in srgb, var(--led-color) 70%, transparent));
  }
  .led:hover:not(:disabled) {
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.15));
  }
  .self-test {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    color: var(--secondary-text-color);
    transition: background-color 0.2s, color 0.2s;
  }
  .self-test svg {
    width: 22px;
    height: 22px;
  }
  .self-test:hover:not(:disabled):not(.confirm) {
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.15));
  }
  .mute {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    color: var(--secondary-text-color);
    transition: background-color 0.2s, color 0.2s;
  }
  .mute:hover:not(:disabled) {
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.15));
  }
  .row.alarming .mute {
    background: var(--state-color);
    color: var(--text-primary-color, #fff);
  }
  .busy svg {
    animation: spin 1s linear infinite;
  }
  .empty {
    padding: 16px;
    color: var(--secondary-text-color);
  }

  @keyframes pulse-bg {
    50% {
      background: color-mix(in srgb, var(--state-color) 28%, transparent);
    }
  }
  @keyframes pulse-shadow {
    0% {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--alarm-color) 60%, transparent);
    }
    100% {
      box-shadow: 0 0 0 12px transparent;
    }
  }
  @keyframes shake {
    0%, 100% { transform: rotate(0); }
    20% { transform: rotate(-12deg); }
    40% { transform: rotate(10deg); }
    60% { transform: rotate(-6deg); }
    80% { transform: rotate(4deg); }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @media (prefers-reduced-motion: reduce) {
    .row.alarming,
    .row.alarming .state-icon,
    .mute-all.active,
    .header-action.stop,
    .busy svg {
      animation: none;
    }
  }
`;

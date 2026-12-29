import { findEntity, isBambu } from './printers';
import { bambuFaultKeys, faultState } from './diagnostics';
import type { Printer } from './printers';
import type { HassEntity, RegistrySnapshot } from '../ha/types';
import { languages, text, type Language } from '../ui/i18n';

export type NotifyDestination = { kind: 'entity' | 'service'; id: string };
export type NotificationStyle = 'standard' | 'android_alarm' | 'android_tts';
export type ReminderKind = 'finish' | 'fault';
export interface NotifyTarget extends NotifyDestination { label: string; available: boolean }
export interface NotificationSettings { enabled: boolean; target: NotifyDestination; language: Language; style: NotificationStyle }
export type AutomationConfig = Record<string, unknown>;
export interface SavedNotification { config: AutomationConfig; settings: NotificationSettings }
export type ServiceCatalog = Record<string, Record<string, { name?: string }>>;
export interface NotificationAction {
  action: string;
  target?: { entity_id: string };
  data: { title: string; message: string; data?: { ttl: number; priority: string; channel?: string; media_stream?: string; tts_text?: string } };
}

const reminders = {
  finish: { owner: 'completion', alias: 'Print complete', title: 'completedTitle' },
  fault: { owner: 'fault', alias: 'Printer fault', title: 'faultNotifications' },
} as const;

function owner(printerId: string, kind: ReminderKind): string {
  return `Managed by Bambu Dashboard Card: ${reminders[kind].owner}-notification/v1/${printerId}`;
}

function identifier(value: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw new Error('Invalid registered device identifier.');
  return value;
}

function sensor(printer: Printer, key: string, domain = 'sensor'): string | undefined {
  const entry = findEntity(printer.entities, key, domain)?.entry;
  if (!entry) return;
  if (entry.device_id !== printer.id || entry.platform !== printer.platform || !/^(?:binary_)?sensor\.[a-z0-9_]+$/.test(entry.entity_id)) {
    throw new Error(`Invalid registered ${key.replaceAll('_', '-')} sensor for this printer.`);
  }
  return entry.entity_id;
}

export function automationId(printerId: string, kind: ReminderKind = 'finish'): string {
  return `bambu_dashboard_${kind}_${identifier(printerId)}`;
}

export function destinationKey(target: NotifyDestination): string { return `${target.kind}:${target.id}`; }

export function discoverNotifyTargets(registry: RegistrySnapshot, states: Record<string, HassEntity>, services: ServiceCatalog): NotifyTarget[] {
  const targets: NotifyTarget[] = registry.entities.filter((entry) => entry.entity_id.startsWith('notify.') && !entry.disabled_by).map((entry) => {
    const state = states[entry.entity_id];
    const device = registry.devices.find((candidate) => candidate.id === entry.device_id);
    return {
      kind: 'entity', id: entry.entity_id,
      label: entry.name || String(state?.attributes.friendly_name || device?.name_by_user || device?.name || entry.original_name || entry.entity_id),
      // A notify entity can be unknown until its first message; only missing/unavailable is unusable.
      available: Boolean(state && state.state !== 'unavailable' && services.notify?.send_message),
    };
  });
  for (const service of Object.keys(services.notify || {})) {
    if (/^mobile_app_[a-z0-9_]+$/.test(service)) targets.push({ kind: 'service', id: `notify.${service}`, label: service.slice('mobile_app_'.length).replaceAll('_', ' '), available: true });
  }
  return targets.sort((left, right) => left.label.localeCompare(right.label) || left.id.localeCompare(right.id));
}

function notificationAction(settings: Pick<NotificationSettings, 'target' | 'style'>, content: { title: string; message: string }): NotificationAction {
  const target = settings.target;
  if (target.kind === 'entity' ? !/^notify\.[a-z0-9_]+$/.test(target.id) : target.kind !== 'service' || !/^notify\.mobile_app_[a-z0-9_]+$/.test(target.id)) {
    throw new Error('Select a specific notification entity or mobile-app destination.');
  }
  if (settings.style !== 'standard' && target.kind !== 'service') throw new Error('Android alarm alerts require a specific mobile_app service; notify.send_message does not accept channel data.');
  // Companion's documented alarm payload uses immediate delivery; ttl=0 can drop an offline cloud push instead of sounding late.
  const data = settings.style === 'android_tts'
    ? { title: content.title, message: 'TTS', data: { ttl: 0, priority: 'high', media_stream: 'alarm_stream', tts_text: content.message } }
    : { ...content, ...(settings.style === 'android_alarm' ? { data: { ttl: 0, priority: 'high', channel: 'alarm_stream' } } : {}) };
  return target.kind === 'entity' ? { action: 'notify.send_message', target: { entity_id: target.id }, data } : { action: target.id, data };
}

// Replace only catalog placeholders, never interpret printer names or reparse HA templates.
function reminderText(template: string, printer: string, project = ''): string {
  return template.replace(/\{(printer|project)\}/g, (_, key) => key === 'printer' ? printer : project);
}

export function buildTestNotification(printer: Printer, settings: Omit<NotificationSettings, 'enabled'>, kind: ReminderKind = 'finish'): NotificationAction {
  const prefix = kind === 'fault' ? text(settings.language, 'faultNotifications') + ' · ' : '';
  return notificationAction(settings, {
    title: prefix + text(settings.language, 'testTitle'),
    message: prefix + reminderText(text(settings.language, 'testMessage'), printer.name),
  });
}

function completionRule(printer: Printer, status: string, deviceName: string, language: Language) {
  if (!isBambu(printer)) throw new Error('Completion automations require a Bambu printer.');
  const task = sensor(printer, 'subtask_name');
  const project = task ? `{{ states('${task}') }}` : '';
  return {
    triggers: [{ trigger: 'state', entity_id: status, from: ['running', 'pause'], to: 'finish' }],
    conditions: [],
    message: reminderText(text(language, 'completedMessage'), `{{ ${deviceName} }}`, project),
  };
}

function faultRule(printer: Printer, status: string, deviceName: string, language: Language) {
  const bambu = isBambu(printer);
  const signals = [`is_state('${status}', '${faultState(printer)}')`];
  const checks = [
    'trigger.from_state is not none',
    "trigger.from_state.state not in ['unknown', 'unavailable', 'offline']",
    `states('${status}') not in ['unknown', 'unavailable', 'offline', 'off']`,
  ];
  if (bambu) {
    for (const key of bambuFaultKeys) {
      const id = sensor(printer, key, 'binary_sensor');
      if (id) signals.push(`is_state('${id}', 'on')`);
    }
    const online = sensor(printer, 'online', 'binary_sensor');
    if (online) checks.push(`is_state('${online}', 'on')`);
  } else {
    checks.push("trigger.from_state.state != 'off'");
  }
  const name = bambu && sensor(printer, 'printer_name');
  const label = name ? `states('${name}') if has_value('${name}') else ${deviceName}` : deviceName;
  const detail = bambu
    ? "a.get('error') or a.get('1-Error') or a.get('code') or a.get('1-Code')"
    : "a.get('error_code')";
  // The template trigger arms on false. Simultaneous status, HMS and print
  // errors count as one episode until all asserted signals have cleared.
  return {
    triggers: [{ trigger: 'template', value_template: `{{ ${signals.join(' or ')} }}` }],
    conditions: [{ condition: 'template', value_template: `{{ ${checks.join(' and ')} }}` }],
    message: reminderText(text(language, 'faultMessage'), `{{ ${label} }}`) +
      ` {% set a = trigger.to_state.attributes %}{{ ${detail} or '' }}`,
  };
}

export function buildNotificationAutomation(printer: Printer, settings: NotificationSettings, kind: ReminderKind = 'finish'): AutomationConfig {
  const id = identifier(printer.id);
  const status = sensor(printer, 'print_status');
  if (!status) throw new Error('The printer has no registered print-status sensor.');
  const name = `device_attr('${id}', 'name_by_user') or device_attr('${id}', 'name') or '${isBambu(printer) ? 'Bambu Lab' : 'Creality'}'`;
  const rule = (kind === 'finish' ? completionRule : faultRule)(printer, status, name, settings.language);
  return {
    id: automationId(id, kind), alias: `Bambu Dashboard · ${reminders[kind].alias} · ${printer.name}`,
    description: owner(id, kind), initial_state: settings.enabled,
    triggers: rule.triggers, conditions: rule.conditions,
    actions: [notificationAction(settings, { title: text(settings.language, reminders[kind].title), message: rule.message })],
    mode: 'queued',
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Compare raw HA configurations without depending on JSON object key order. */
export function sameConfig(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left) && Array.isArray(right)) return left.length === right.length && left.every((value, index) => sameConfig(value, right[index]));
  if (!isRecord(left) || !isRecord(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && sameConfig(left[key], right[key]));
}

export function parseNotificationAutomation(printer: Printer, value: unknown, kind: ReminderKind = 'finish'): SavedNotification {
  if (!isRecord(value) || value.id !== automationId(printer.id, kind) || value.description !== owner(printer.id, kind)) {
    throw new Error('This automation ID is owned by another configuration. It will not be overwritten.');
  }
  const actions = value.actions;
  const action = Array.isArray(actions) && actions.length === 1 && isRecord(actions[0]) ? actions[0] : undefined;
  const entityId = action && isRecord(action.target) ? action.target.entity_id : undefined;
  const target: NotifyDestination = action?.action === 'notify.send_message' && typeof entityId === 'string'
    ? { kind: 'entity', id: entityId } : { kind: 'service', id: String(action?.action) };
  const title = action && isRecord(action.data) ? action.data.title : undefined;
  const data = action && isRecord(action.data) ? action.data : undefined;
  const style: NotificationStyle = data?.message === 'TTS' && isRecord(data.data) && data.data.media_stream === 'alarm_stream'
    ? 'android_tts' : data?.data !== undefined ? 'android_alarm' : 'standard';
  const language = languages.find((code) => text(code, reminders[kind].title) === title);
  if (typeof value.initial_state !== 'boolean' || !language || typeof value.alias !== 'string') {
    throw new Error('The managed notification automation was customized or has an unsupported version. Duplicate it before editing.');
  }
  const settings: NotificationSettings = { enabled: value.initial_state, target, language, style };
  const expected = { ...buildNotificationAutomation(printer, settings, kind), alias: value.alias };
  if (!sameConfig(value, expected)) throw new Error('The managed notification automation was customized or its sensor IDs changed. Review it in HA before saving.');
  return { config: value, settings };
}

export function runtimeAutomation(states: Record<string, HassEntity>, printerId: string, kind: ReminderKind = 'finish'): HassEntity | undefined {
  const id = automationId(printerId, kind);
  return Object.values(states).find((entity) => entity.entity_id.startsWith('automation.') && entity.attributes.id === id);
}

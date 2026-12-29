import { afterEach, describe, expect, it, vi } from 'vitest';
import { automationId, buildNotificationAutomation, buildTestNotification, parseNotificationAutomation } from '../src/domain/notifications';
import type { NotificationSettings } from '../src/domain/notifications';
import { NotificationClient } from '../src/ha/notifications';
import { CompletionNotifications, FaultNotifications } from '../src/ui/completion-notifications';
import { languages } from '../src/ui/i18n';
import { diagnosticFixture } from './diagnostic-fixtures';

const speech: NotificationSettings = {
  enabled: true, target: { kind: 'service', id: 'notify.mobile_app_owner' }, language: 'zh', style: 'android_tts',
};
const missing = () => Response.json({ message: 'Resource not found' }, { status: 404 });
afterEach(() => document.body.replaceChildren());

describe('independent fault reminders', () => {
  it('binds one rising-edge template to this A1 only and protects the separate completion rule', () => {
    const api = diagnosticFixture();
    const printer = api.printer();
    const fault = buildNotificationAutomation(printer, speech, 'fault');
    const finish = buildNotificationAutomation(printer, speech);
    expect(fault.id).not.toBe(finish.id);
    expect(fault.triggers).toEqual([{ trigger: 'template', value_template: expect.any(String) }]);
    const trigger = JSON.stringify(fault.triggers);
    for (const id of ['sensor.one_print_status', 'binary_sensor.one_hms_errors', 'binary_sensor.one_print_error']) expect(trigger).toContain(id);
    expect(trigger).not.toContain('two_');
    expect(JSON.stringify(fault.conditions)).toContain('binary_sensor.one_online');
    expect(JSON.stringify(fault.actions)).toContain('出现故障');
    expect(JSON.stringify(fault.actions)).not.toContain('打印已完成');
    expect(() => parseNotificationAutomation(printer, finish, 'fault')).toThrow('owned');
    expect(() => parseNotificationAutomation(printer, fault)).toThrow('owned');
    expect(() => parseNotificationAutomation(printer, { ...fault, triggers: finish.triggers }, 'fault')).toThrow('customized');
    expect(() => parseNotificationAutomation(printer, { ...fault, conditions: [] }, 'fault')).toThrow('customized');
  });

  it('uses the registered Creality state and code without Bambu diagnostics or completion actions', () => {
    const api = diagnosticFixture();
    api.registry.devices.push({ id: 'ender', model: 'F027', name: 'Mega' });
    api.registry.entities.push({ device_id: 'ender', platform: 'ha_creality_ws', entity_id: 'sensor.renamed', translation_key: 'print_status' });
    const printer = api.printer('ender');
    const rule = buildNotificationAutomation(printer, speech, 'fault');
    expect(rule.triggers).toEqual([{ trigger: 'template', value_template: "{{ is_state('sensor.renamed', 'error') }}" }]);
    expect(JSON.stringify(rule.actions)).toContain('error_code');
    expect(JSON.stringify(rule)).not.toContain('binary_sensor.');
    expect(parseNotificationAutomation(printer, rule, 'fault').settings).toEqual(speech);
    expect(() => buildNotificationAutomation(printer, speech)).toThrow('Bambu');
  });

  it('omits disabled diagnostics and rejects cross-device, cross-platform and unsafe sensor bindings', () => {
    const printer = diagnosticFixture().printer();
    const flag = printer.entities.find((e) => e.entry.translation_key === 'print_error')!.entry;
    flag.disabled_by = 'user';
    expect(JSON.stringify(buildNotificationAutomation(printer, speech, 'fault').triggers)).not.toContain('one_print_error');
    flag.disabled_by = null;
    const original = { ...flag };
    for (const change of [{ device_id: 'other' }, { platform: 'ha_creality_ws' }, { entity_id: "binary_sensor.x') }}" }]) {
      Object.assign(flag, original, change);
      expect(() => buildNotificationAutomation(printer, speech, 'fault')).toThrow('print-error');
    }
  });

  it('round-trips all languages and delivery styles and labels a manual test as a test', () => {
    const printer = { ...diagnosticFixture().printer(), name: "{{ states('sensor.secret') }}" };
    for (const language of languages) {
      for (const style of ['standard', 'android_alarm', 'android_tts'] as const) {
        const settings: NotificationSettings = { ...speech, language, style,
          target: style === 'standard' ? { kind: 'entity', id: 'notify.phone' } : speech.target };
        const rule = buildNotificationAutomation(printer, settings, 'fault');
        expect(parseNotificationAutomation(printer, rule, 'fault').settings).toEqual(settings);
        expect(JSON.stringify(rule.actions)).not.toMatch(/sensor\.secret|\{printer\}/);
      }
    }
    const test = buildTestNotification(printer, speech, 'fault');
    expect(test.data.data?.tts_text).toContain('测试提醒');
    expect(test.data.data?.media_stream).toBe('alarm_stream');
  });

  it('toggles only the corresponding fault runtime entity when the stored switch already matches', async () => {
    const callService = vi.fn();
    const api = diagnosticFixture({ callService });
    const printer = api.printer();
    const rule = buildNotificationAutomation(printer, speech, 'fault');
    for (const kind of ['finish', 'fault'] as const) {
      const entity_id = 'automation.' + kind;
      api.hass.states[entity_id] = { entity_id, state: 'off', attributes: { id: automationId(printer.id, kind) } };
    }
    api.hass.fetchWithAuth = vi.fn().mockResolvedValueOnce(Response.json(rule)).mockResolvedValueOnce(Response.json({ result: 'ok' }));
    await new NotificationClient(api.hass, 'fault').save(printer, speech, rule);
    expect(callService).toHaveBeenCalledExactlyOnceWith('automation', 'turn_on', { entity_id: 'automation.fault' });
  });

  it('edits and saves a fault destination without changing the completion form or sending anything', async () => {
    const api = diagnosticFixture({ user: { is_admin: true }, callService: vi.fn() });
    const printer = api.printer();
    const finish = buildNotificationAutomation(printer, speech);
    const writes: string[] = [];
    api.hass.callWS = vi.fn().mockResolvedValue({ notify: { mobile_app_owner: {}, mobile_app_other: {} } });
    api.hass.fetchWithAuth = vi.fn(async (path, options) => {
      if (options?.method === 'POST') {
        writes.push(path);
        return Response.json({ result: 'ok' });
      }
      return path.endsWith(String(finish.id)) ? Response.json(finish) : missing();
    });
    const done = new CompletionNotifications(), fault = new FaultNotifications();
    for (const el of [done, fault]) {
      Object.assign(el, { printer, hass: api.hass, registry: api.registry, language: 'zh' });
      document.body.append(el);
    }
    const checkbox = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLInputElement>('input')!;
    await vi.waitFor(() => expect(checkbox(done).checked).toBe(true));
    expect(checkbox(fault).checked).toBe(false);
    const recipient = fault.shadowRoot!.querySelector<HTMLSelectElement>('select[aria-label="接收手机 / 通知目标"]')!;
    recipient.value = 'service:notify.mobile_app_other';
    recipient.dispatchEvent(new Event('change'));
    checkbox(fault).click();
    await fault.updateComplete;
    fault.shadowRoot!.querySelector<HTMLButtonElement>('.primary')!.click();
    await vi.waitFor(() => expect(writes).toEqual(['/api/config/automation/config/bambu_dashboard_fault_printer-one']));
    expect(checkbox(done).checked).toBe(true);
    expect(done.shadowRoot!.querySelectorAll('select')[1].value).toBe('service:notify.mobile_app_owner');
    expect(api.hass.callService).not.toHaveBeenCalled();
  });
});

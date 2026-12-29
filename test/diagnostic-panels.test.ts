import { afterEach, describe, expect, it, vi } from 'vitest';
import { BambuPrinterDiagnostics } from '../src/ui/diagnostics';
import { BambuDashboardCard } from '../src/card';
import { diagnosticFixture } from './diagnostic-fixtures';

afterEach(() => document.body.replaceChildren());

describe('diagnostic detail blocks', () => {
  it('opens the matching HA entry for each A1 even offline, without sending a printer command', async () => {
    const api = diagnosticFixture({ user: { is_admin: true }, callService: vi.fn(), callApi: vi.fn().mockResolvedValue([]) });
    for (const entry of api.registry.entities) {
      entry.config_entry_id = entry.translation_key === 'print_status' ? 'entry-' + entry.device_id : 'unrelated';
    }
    api.hass.states['binary_sensor.one_online'].state = 'off';
    api.hass.states['sensor.one_print_status'].state = 'offline';
    const card = new BambuDashboardCard();
    card.setConfig({ type: 'custom:bambu-dashboard-card', language: 'zh' });
    card.hass = api.hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    const link = (node: ParentNode) => node.querySelector('.connection-settings')?.getAttribute('href');
    const path = '/config/integrations/integration/bambu_lab?config_entry=entry-printer-';
    await vi.waitFor(() => expect(root.querySelectorAll('.tile-health .connection-settings')).toHaveLength(2));
    const tiles = [...root.querySelectorAll('.printer-card')];
    const offline = tiles.find((tile) => tile.textContent!.includes('Workshop'))!;
    expect(offline.querySelector('.tile-diagnostics')?.textContent).toContain('离线');
    expect(link(offline)).toBe(path + 'one');
    expect(link(tiles.find((tile) => tile !== offline)!)).toBe(path + 'two');
    offline.querySelector<HTMLButtonElement>('.card-heading')!.click();
    await vi.waitFor(() => expect(link(root.querySelector('.device-health')!)).toBe(path + 'one'));
    const second = [...root.querySelectorAll<HTMLButtonElement>('.printer-link')].find((item) => item.textContent!.includes('Studio'))!;
    second.click();
    await vi.waitFor(() => expect(link(root.querySelector('.device-health')!)).toBe(path + 'two'));
    card.hass = { ...api.hass, user: { is_admin: false } };
    await vi.waitFor(() => expect(root.querySelector('.connection-settings')).toBeNull());
    expect(api.hass.callService).not.toHaveBeenCalled();
  });

  it('omits connection links for missing or ambiguous owners and users without admin rights', async () => {
    const api = diagnosticFixture({ user: { is_admin: true } });
    const status = api.registry.entities.find((entry) => entry.entity_id === 'sensor.one_print_status')!;
    status.config_entry_id = 'target';
    api.registry.entities.push({ ...status, entity_id: 'sensor.alternate_print_status', config_entry_id: 'other' });
    const card = new BambuDashboardCard();
    card.hass = api.hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelectorAll('.tile-health')).toHaveLength(2));
    expect(root.querySelector('.connection-settings')).toBeNull();
    api.registry.entities.pop();
    card.hass = { ...api.hass, user: { is_admin: false } };
    await card.updateComplete;
    expect(root.querySelector('.connection-settings')).toBeNull();
    card.hass = api.hass;
    await card.updateComplete;
    expect(root.querySelectorAll('.connection-settings')).toHaveLength(1);
  });

  it('shows alarms, rejected help links and offline uncertainty without an all-clear badge', async () => {
    const api = diagnosticFixture();
    api.hass.states['binary_sensor.one_hms_errors'].state = 'on';
    api.hass.states['binary_sensor.one_hms_errors'].attributes = { Count: 1, '1-Code': 'HMS_SYNTHETIC', '1-Error': 'Synthetic fan alarm', '1-Wiki': 'javascript:alert(1)' };
    const element = new BambuPrinterDiagnostics();
    Object.assign(element, { printer: api.printer(), language: 'zh' });
    document.body.append(element);
    await element.updateComplete;
    expect(element.textContent).toContain('Synthetic fan alarm');
    expect(element.textContent).toContain('官方帮助链接不可用');
    expect(element.querySelector('a')).toBeNull();
    expect(element.querySelector('.diagnostic-state')!.classList.contains('alert')).toBe(true);
    api.hass.states['binary_sensor.one_online'].state = 'off';
    element.printer = api.printer();
    await element.updateComplete;
    expect(element.textContent).toContain('以下为最后上报状态');
    expect(element.querySelector('.diagnostic-state')!.classList.contains('clear')).toBe(false);
  });

  it('updates device readings from HA and preserves zero/unsupported/disabled states and the usage estimate label', async () => {
    const api = diagnosticFixture();
    const element = new BambuPrinterDiagnostics();
    Object.assign(element, { printer: api.printer(), language: 'zh', variant: 'device' });
    document.body.append(element);
    await element.updateComplete;
    expect(element.textContent).toContain('-48 dBm');
    expect(element.textContent).toContain('硬化钢');
    expect(element.textContent).toContain('0.4 mm');
    expect(element.textContent).toContain('累计使用（估算）');
    api.hass.states['sensor.one_wifi_signal'].state = '0';
    api.registry.entities.find((entry) => entry.translation_key === 'nozzle_type' && entry.device_id === 'printer-one')!.disabled_by = 'user';
    element.printer = api.printer();
    await element.updateComplete;
    expect(element.textContent).toContain('0 dBm');
    expect(element.textContent).toContain('已禁用');
  });

  it('keeps diagnostics and both reminders as independent draggable cards for each A1', async () => {
    const api = diagnosticFixture({ callApi: vi.fn().mockResolvedValue([]) });
    api.registry.devices.push({ id: 'external-one', name: 'External', model: 'External Spool', via_device_id: 'printer-one' });
    api.registry.entities.push({ entity_id: 'sensor.one_external_spool', device_id: 'external-one', platform: 'bambu_lab', translation_key: 'external_spool' });
    api.hass.states['sensor.one_external_spool'] = { entity_id: 'sensor.one_external_spool', state: 'PLA', attributes: { type: 'PLA' } };
    api.hass.states['sensor.one_stage'].state = 'heatbed_preheating';
    const dashboard = new BambuDashboardCard();
    dashboard.setConfig({ type: 'custom:bambu-dashboard-card', language: 'zh' });
    dashboard.hass = api.hass;
    document.body.append(dashboard);
    await vi.waitFor(() => expect(dashboard.shadowRoot!.querySelectorAll('.printer-link')).toHaveLength(2));
    [...dashboard.shadowRoot!.querySelectorAll<HTMLButtonElement>('.printer-link')].find((button) => button.textContent!.includes('Workshop'))!.click();
    await vi.waitFor(() => expect(dashboard.shadowRoot!.querySelectorAll('[data-layout-id]')).toHaveLength(12));
    const root = dashboard.shadowRoot!;
    for (const id of ['alerts', 'temperature-history', 'device-health', 'recent-events', 'notifications', 'fault-notifications']) expect(root.querySelector(`[data-layout-id="${id}"]`)).not.toBeNull();
    expect(root.querySelector('.job-stage')!.textContent).toContain('预热热床');
    expect(root.querySelector('.detail-metrics')!.textContent).toContain('热端风扇');
    [...root.querySelectorAll<HTMLButtonElement>('.layout-actions button')].find((button) => button.textContent!.includes('编辑布局'))!.click();
    await vi.waitFor(() => expect(root.querySelectorAll('.layout-card-content[inert]')).toHaveLength(12));
    expect(root.querySelectorAll('[data-layout-handle]')).toHaveLength(12);
    [...root.querySelectorAll<HTMLButtonElement>('.printer-link')].find((button) => button.textContent!.includes('Studio'))!.click();
    await vi.waitFor(() => expect(root.querySelectorAll('[data-layout-id]')).toHaveLength(11));
  });
});

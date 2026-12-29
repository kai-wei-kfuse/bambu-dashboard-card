import { afterEach, describe, expect, it, vi } from 'vitest';
import { BambuDashboardCard } from '../src/card';
import { externalCameras, resolveCameraSource } from '../src/domain/cameras';
import { fleetState } from '../src/domain/fleet';
import { historySpecs, recentPrinterEvents } from '../src/domain/history';
import { buildNotificationAutomation } from '../src/domain/notifications';
import { canStart, discoverPrinters, previewVersion, speedPercentage } from '../src/domain/printers';
import { estimateCompletion, remainingDuration } from '../src/domain/timing';
import { BambuClient } from '../src/ha/client';
import { diagnosticFixture } from './diagnostic-fixtures';
import { options, project } from './fixtures';

afterEach(() => document.body.replaceChildren());

function mixedFleet() {
  const callApi = vi.fn().mockResolvedValue([]);
  const fetchWithAuth = vi.fn().mockImplementation(async () => new Response(new Uint8Array([1])));
  const api = diagnosticFixture({ callApi, fetchWithAuth, callService: vi.fn() });
  const { registry, hass } = api;
  registry.devices.push({ id: 'mega', name_by_user: 'My Ender', model: 'F027', identifiers: [['ha_creality_ws', 'printer.invalid']] });
  const add = (id: string, key: string, state: string, unit?: string) => {
    registry.entities.push({ device_id: 'mega', platform: 'ha_creality_ws', entity_id: id, translation_key: key });
    hass.states[id] = { entity_id: id, state, attributes: unit ? { unit_of_measurement: unit } : {} };
  };
  add('sensor.renamed', 'print_status', 'printing');
  hass.states['sensor.renamed'].attributes = { file: 'Bracket.gcode', progress: 99 };
  add('sensor.progress', 'print_progress', '0', '%');
  add('sensor.seconds', 'print_left_time', '4500', 's');
  add('sensor.head', 'nozzle_temperature', '219', '°C');
  add('sensor.plate', 'bed_temperature', '51', '°C');
  add('number.hotend', 'nozzle_target', '220', '°C');
  add('number.buildplate', 'bed_target', '55', '°C');
  add('sensor.speed', 'feedrate_pct', '82', '%');
  add('sensor.layer', 'current_layer', '3');
  add('sensor.layers', 'total_layers', '101');
  add('button.pause', 'pause_print', 'unknown');
  add('light.mega', 'light', 'on');
  add('camera.ender', 'printer_camera', 'idle');
  add('image.ender', 'current_print_preview', 'unknown');
  hass.states['camera.mi'] = { entity_id: 'camera.mi', state: 'streaming', attributes: { supported_features: 2 } };
  return { ...api, callApi, fetchWithAuth, mega: () => api.printer('mega'), status: hass.states['sensor.renamed'] };
}

describe('Creality WebSocket monitoring', () => {
  it('discovers renamed entities in selected order, preserving zero, seconds and original HA state', () => {
    const { registry, hass, mega } = mixedFleet();
    const selected = discoverPrinters(registry, hass, { type: 'custom:bambu-dashboard-card', discovery: 'selected', devices: ['mega', 'printer-one'] });
    expect(selected.map((p) => p.id)).toEqual(['mega', 'printer-one']);
    expect(mega()).toMatchObject({ name: 'My Ender', model: 'Ender-3 V3 Mega', status: 'running', task: 'Bracket.gcode', progress: 0, ams: [] });
    expect(mega().allEntities.find((e) => e.entry.entity_id === 'sensor.renamed')?.state?.state).toBe('printing');
    expect(speedPercentage(mega())).toBe(82);
    expect(remainingDuration(mega())).toBe(4_500_000);
    expect(estimateCompletion(mega(), 1000)).toBe(4_501_000);
    hass.states['sensor.progress'].state = 'unknown';
    expect(mega().progress).toBeNull();
    registry.entities.find((e) => e.entity_id === 'sensor.renamed')!.disabled_by = 'user';
    expect(mega()).toBeUndefined();
  });

  it('shows an estimate pending during Mega warm-up and accepts the first ETA even at 0% progress', async () => {
    const { hass, mega } = mixedFleet();
    hass.states['sensor.seconds'].state = '0';
    const card = new BambuDashboardCard();
    card.setConfig({ type: 'custom:bambu-dashboard-card', default_device: 'mega', language: 'zh' });
    card.hass = hass;
    document.body.append(card);
    const summary = () => card.shadowRoot!.querySelector('.job-summary');
    await vi.waitFor(() => expect(summary()?.textContent).toContain('估算中'));
    expect(summary()!.querySelector('time')).toBeNull();
    expect(remainingDuration(mega())).toBe(0);
    hass.states['sensor.seconds'].state = '600';
    card.hass = { ...hass };
    await vi.waitFor(() => expect(summary()?.textContent).toContain('10 分钟'));
    expect(summary()!.querySelector('time')).not.toBeNull();
  });

  it('keeps busy, cancelled, error, disconnected and unknown states distinct, without a running ETA', () => {
    const { status, mega } = mixedFleet();
    for (const [state, group] of [
      ['processing', 'printing'], ['paused', 'printing'], ['stopped', 'idle'], ['completed', 'idle'],
      ['off', 'offline'], ['unavailable', 'offline'], ['error', 'attention'],
    ]) {
      status.state = state;
      expect(fleetState(mega())).toMatchObject({ [group]: true });
      expect(estimateCompletion(mega(), 1000)).toBeNull();
    }
    status.attributes.error_code = 2111;
    expect(fleetState(mega()).diagnostic).toMatchObject({ errorCode: '2111', status: 'alert' });
    for (const state of ['unknown', 'future_state']) {
      status.state = state;
      expect(fleetState(mega())).toMatchObject({ idle: false, offline: false, diagnostic: { status: 'unknown' } });
    }
  });

  it('normalizes recorded states without querying Bambu fault entities', () => {
    const { mega } = mixedFleet();
    const specs = historySpecs(mega(), 'events');
    expect(specs).toHaveLength(1);
    const points = ['printing', 'paused', 'printing', 'completed'].map((state, time) => ({ entityId: 'sensor.renamed', state, time }));
    const events = recentPrinterEvents(specs, new Map([['sensor.renamed', points]]), 0, 4);
    expect(events.map((event) => event.state)).toEqual(['finish', 'running', 'pause', 'running']);
    expect(events[1].previous).toBe('pause');
  });

  it('offers the Xiaomi camera externally, never another printer camera, and loads first previews via HA', () => {
    const { registry, hass, mega } = mixedFleet();
    expect(externalCameras(hass.states, registry).map((camera) => camera.entityId)).toEqual(['camera.mi']);
    expect(resolveCameraSource(mega(), { version: 1, entityId: null }, hass.states, registry).entityId).toBe('camera.ender');
    expect(resolveCameraSource(mega(), { version: 1, entityId: 'camera.mi' }, hass.states, registry)).toMatchObject({ streaming: true, external: true });
    expect(previewVersion(mega())).toBe('Bracket.gcode');
    hass.states['image.ender'].state = 'unavailable';
    expect(previewVersion(mega())).toBeNull();
  });

  it('rejects cross-platform controls, print uploads and completion automations even for merged registry devices', async () => {
    const { registry, hass, mega, status, callApi } = mixedFleet();
    registry.entities.push({ device_id: 'mega', entity_id: 'button.one_pause', platform: 'bambu_lab', translation_key: 'pause' });
    expect(mega().allEntities.every((e) => e.entry.platform === 'ha_creality_ws')).toBe(true);
    const client = new BambuClient(hass);
    const pause = mega().entities.find((binding) => binding.entry.entity_id === 'button.pause');
    await expect(client.press({ ...mega(), pause }, 'pause')).rejects.toThrow('does not belong');
    status.state = 'idle';
    expect(canStart(mega())).toBe(false);
    await expect(client.ensureFile(mega(), project)).rejects.toThrow();
    await expect(client.start(mega(), 'cache/foo.3mf', options)).rejects.toThrow();
    expect(() => buildNotificationAutomation(mega(), { enabled: true, target: { kind: 'entity', id: 'notify.phone' }, style: 'standard', language: 'en' })).toThrow('Bambu');
    expect(callApi).not.toHaveBeenCalled();
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it('renders a Creality-only selection, updates faults live and requests only its own history and image', async () => {
    const { hass, status, callApi, fetchWithAuth } = mixedFleet();
    const card = new BambuDashboardCard();
    card.setConfig({ type: 'custom:bambu-dashboard-card', discovery: 'selected', devices: ['mega'], language: 'zh' });
    card.hass = hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelector('.current-job')).not.toBeNull());
    expect(root.querySelector('.job-summary')!.textContent).toContain('1 小时 15 分钟');
    expect(root.querySelector('.job-summary')!.textContent).toContain('3 / 101');
    expect(root.querySelector('.live-metrics')!.textContent).toContain('219 °C');
    expect(root.querySelector('.live-metrics')!.textContent).toContain('→ 55 °C');
    expect(root.querySelector('.job-name')!.textContent).toBe('Bracket.gcode');
    expect(root.querySelector('.controls-panel, .device-health, bambu-completion-notifications')).toBeNull();
    expect(root.querySelector('bambu-fault-notifications')?.shadowRoot?.querySelector('h2')?.textContent).toBe('打印机故障提醒');
    expect(root.querySelectorAll('.tabs button')).toHaveLength(2);
    expect(fetchWithAuth).toHaveBeenCalledWith('/api/image_proxy/image.ender?v=Bracket.gcode', expect.anything());
    expect(callApi.mock.calls.map(([method, path]) => {
      expect(method).toBe('GET');
      return new URL(path, 'https://ha.invalid').searchParams.get('filter_entity_id');
    }).sort()).toEqual(['sensor.head,number.hotend,sensor.plate,number.buildplate', 'sensor.renamed']);
    status.state = 'error';
    status.attributes.error_code = 'E-123';
    card.hass = { ...hass };
    await vi.waitFor(() => expect(root.querySelector('.alerts-panel')!.textContent).toContain('E-123'));
    status.state = 'unavailable';
    card.hass = { ...hass };
    await vi.waitFor(() => expect(root.querySelector('.alerts-panel')!.textContent).toContain('打印机离线'));
    status.state = 'printing';
    card.hass = { ...hass };
    await vi.waitFor(() => expect(root.querySelector('.alerts-panel')!.textContent).toContain('未发现上报故障'));
    expect(root.querySelector('.alerts-panel')!.textContent).not.toContain('E-123');
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it('leaves Bambu-only tabs when switching to an Ender and keeps it out of the start dialog', async () => {
    const { hass, status } = mixedFleet();
    status.state = 'idle';
    const card = new BambuDashboardCard();
    card.hass = hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelectorAll('.printer-card')).toHaveLength(3));
    const click = (selector: string, name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>(selector)].find((el) => el.textContent!.includes(name))!.click();
    click('.tabs button', 'Filament');
    await card.updateComplete;
    expect(root.querySelector('.ams-section')).not.toBeNull();
    click('.printer-link', 'My Ender');
    await vi.waitFor(() => expect(root.querySelector('.current-job')).not.toBeNull());
    expect(root.querySelector('.ams-section, .controls-panel')).toBeNull();
    click('.printer-link', 'Studio');
    await vi.waitFor(() => expect(root.querySelector('.controls-panel .primary')).not.toBeNull());
    root.querySelector<HTMLButtonElement>('.controls-panel .primary')!.click();
    await card.updateComplete;
    expect([...root.querySelectorAll<HTMLOptionElement>('.dialog select[aria-label="Target printer"] option')].map((el) => el.value))
      .toEqual(['printer-two', 'printer-one']);
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

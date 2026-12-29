import { afterEach, describe, expect, it, vi } from 'vitest';
import { BambuDashboardCard } from '../src/card';
import type { BambuDashboardEditor } from '../src/editor';
import type { CardConfig } from '../src/ha/types';
import { languageFor } from '../src/ui/i18n';
import type { BambuFileImage } from '../src/ui/media';
import { fixtureHass, fixtureRegistry, project, slicedProject } from './fixtures';

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

describe('complete dashboard', () => {
  it('keeps the studio view separate from printer counts, choices, filters and detail', async () => {
    const card = new BambuDashboardCard();
    const hass = fixtureHass();
    const calls = vi.spyOn(hass, 'callWS');
    const entity = 'camera.workshop';
    hass.states[entity] = { entity_id: entity, state: 'idle', attributes: { friendly_name: 'Studio', supported_features: 2 } };
    card.hass = hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelectorAll('.printer-card')).toHaveLength(2));
    expect(root.querySelector('.studio-camera')).toBeNull();
    card.setConfig({ type: 'custom:bambu-dashboard-card', studio_camera: entity });
    await card.updateComplete;
    expect(root.querySelectorAll('.printer-grid > article')).toHaveLength(3);
    expect(root.querySelector('.stats b')!.textContent).toBe('2');
    expect(root.querySelector('.studio-camera h2')!.textContent).toContain('Studio');
    expect(root.querySelector('.studio-camera bambu-dashboard-camera')).toHaveProperty('entity', entity);
    const filters = root.querySelectorAll<HTMLButtonElement>('.fleet-filters button');
    filters[1].click();
    await card.updateComplete;
    expect(root.querySelector('.studio-camera')).toBeNull();
    filters[0].click();
    await card.updateComplete;
    expect(root.querySelector('.studio-camera')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.printer-card .card-heading')!.click();
    await card.updateComplete;
    expect(root.querySelector('.studio-camera')).toBeNull();
    expect(calls.mock.calls.some(([msg]) => msg.type === 'frontend/set_user_data')).toBe(false);
  });

  it('rejects stream URLs and shows a studio camera only when its own entity is ready', async () => {
    const card = new BambuDashboardCard();
    const config = { type: 'custom:bambu-dashboard-card', studio_camera: 'camera.workshop' };
    expect(() => card.setConfig({ ...config, studio_camera: 'rtsp://example.org/live' })).toThrow(/studio_camera/);
    card.setConfig(config);
    const hass = fixtureHass();
    card.hass = hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    const player = () => root.querySelector('.studio-camera bambu-dashboard-camera');
    await vi.waitFor(() => expect(root.querySelector('.studio-camera .camera-source-message')).not.toBeNull());
    expect(player()).toBeNull();
    for (const state of ['idle', 'unavailable', 'unknown', 'streaming']) {
      const camera = { entity_id: config.studio_camera, state, attributes: {} };
      card.hass = { ...hass, states: { ...hass.states, [config.studio_camera]: camera } };
      await card.updateComplete;
      if (['idle', 'streaming'].includes(state)) expect(player()).toHaveProperty('entity', config.studio_camera);
      else expect(player()).toBeNull();
    }
  });

  it('labels filament groups by the actual AMS model and keeps external-spool colors with their printer', async () => {
    const registry = fixtureRegistry();
    Object.assign(registry.devices.find((device) => device.id === 'ams-one')!, { name_by_user: 'My feeder', model: 'AMS Lite' });
    const hass = fixtureHass({
      callWS: async <T>(message: Record<string, unknown>) => {
        if (message.type === 'config/device_registry/list') return registry.devices as T;
        if (message.type === 'config/entity_registry/list') return registry.entities as T;
        throw new Error('Unexpected fixture request');
      },
    });
    const card = new BambuDashboardCard();
    card.hass = hass;
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    const tiles = [...card.shadowRoot!.querySelectorAll<HTMLElement>('.printer-card')];
    const workshop = tiles.find((tile) => tile.querySelector('.heading-copy')!.textContent!.includes('Workshop'))!;
    const studio = tiles.find((tile) => tile.querySelector('.heading-copy')!.textContent!.includes('Studio'))!;
    expect(workshop.querySelector('.filament-source')!.textContent).toContain('AMS Lite');
    expect(workshop.querySelector('.filament-group')!.getAttribute('title')).toBe('My feeder');
    expect(workshop.querySelectorAll('.filament-dot')).toHaveLength(4);
    expect(studio.querySelector('.filament-source')!.textContent).toContain('External spool');
    expect(studio.querySelectorAll('.filament-dot')).toHaveLength(1);
    expect(studio.querySelector('.filament-source')!.textContent).not.toContain('AMS Lite');
  });

  it('shows each overview speed percentage and updates it from HA without sending a command', async () => {
    const registry = fixtureRegistry();
    registry.entities.push({ entity_id: 'sensor.one_speed_profile', device_id: 'printer-one', platform: 'bambu_lab', translation_key: 'speed_profile' });
    const hass = fixtureHass({
      callWS: async <T>(message: Record<string, unknown>) => {
        if (message.type === 'config/device_registry/list') return registry.devices as T;
        if (message.type === 'config/entity_registry/list') return registry.entities as T;
        throw new Error('Unexpected fixture request');
      },
      callService: vi.fn(),
    });
    hass.states['sensor.one_speed_profile'] = { entity_id: 'sensor.one_speed_profile', state: 'standard', attributes: { modifier: 124 } };
    const card = new BambuDashboardCard();
    card.hass = hass;
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.tile-speed')).toHaveLength(2));
    expect([...card.shadowRoot!.querySelectorAll('.tile-speed strong')].map((item) => item.textContent)).toContain('124%');
    hass.states['sensor.one_speed_profile'] = { ...hass.states['sensor.one_speed_profile'], attributes: { modifier: 55 } };
    card.hass = { ...hass, states: { ...hass.states } };
    await card.updateComplete;
    expect([...card.shadowRoot!.querySelectorAll('.tile-speed strong')].map((item) => item.textContent)).toContain('55%');
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it('uses printer/HA title hierarchy and renders an ETA below remaining time in the HA timezone', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T15:30:00Z'));
    const registry = fixtureRegistry();
    registry.devices[0].name = 'A1_HA_IDENTIFIER';
    registry.entities.push({ entity_id: 'sensor.one_printer_name', device_id: 'printer-one', platform: 'bambu_lab', translation_key: 'printer_name' });
    const hass = fixtureHass({
      config: { time_zone: 'Asia/Shanghai' },
      callWS: async <T>(message: Record<string, unknown>) => {
        if (message.type === 'config/device_registry/list') return registry.devices as T;
        if (message.type === 'config/entity_registry/list') return registry.entities as T;
        if (message.type === 'get_services') return {} as T;
        throw new Error('Unexpected test request');
      },
    });
    hass.states['sensor.one_printer_name'] = { entity_id: 'sensor.one_printer_name', state: 'My workshop printer', attributes: {} };
    const card = new BambuDashboardCard();
    card.hass = hass;
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    const sidebar = [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.printer-link')].find((button) => button.textContent!.includes('My workshop printer'))!;
    expect(sidebar.textContent).toContain('A1_HA_IDENTIFIER');
    sidebar.click();
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('h1')!.textContent).toBe('My workshop printer');
    expect(card.shadowRoot!.querySelector('.ha-name')!.textContent).toContain('A1_HA_IDENTIFIER');
    const time = card.shadowRoot!.querySelector<HTMLTimeElement>('.job-summary .completion-estimate time')!;
    expect(time.dateTime).toBe('2026-01-01T16:45:00.000Z');
    expect(time.textContent).toContain('01/02');
    expect(time.textContent).toContain('00:45');
    expect(time.parentElement!.parentElement!.textContent).toContain('Remaining');
  });

  it('refreshes estimates every minute and releases the clock on disconnect', async () => {
    let now = Date.parse('2026-01-01T00:00:00Z');
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const card = new BambuDashboardCard();
    card.hass = fixtureHass();
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    const time = () => card.shadowRoot!.querySelector<HTMLTimeElement>('.printer-card .completion-estimate time')!.dateTime;
    expect(time()).toBe('2026-01-01T01:15:00.000Z');
    now += 60_000;
    await vi.advanceTimersByTimeAsync(60_000);
    await card.updateComplete;
    expect(time()).toBe('2026-01-01T01:16:00.000Z');
    card.remove();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('renders every discovered printer, navigates details, and exposes the complete parameter list', async () => {
    const card = new BambuDashboardCard();
    card.setConfig({ type: 'custom:bambu-dashboard-card' });
    card.hass = fixtureHass();
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    const printerButtons = [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.printer-link')];
    printerButtons.find((button) => button.textContent!.includes('Workshop'))!.click();
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('.detail-grid')).not.toBeNull();
    expect(card.shadowRoot!.textContent).toContain('Modular desk organizer');
    expect(card.shadowRoot!.querySelector('.job-summary')!.textContent).toContain('1 h 15 min');
    expect(card.shadowRoot!.querySelector<HTMLSelectElement>('.field select')!.value).toBe('standard');
    const parameters = [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.tabs button')].find((button) => button.textContent!.includes('All parameters'))!;
    parameters.click();
    await card.updateComplete;
    const expectedCount = fixtureRegistry().entities.filter((entry) => entry.device_id === 'printer-one' || entry.device_id === 'ams-one').length;
    expect(card.shadowRoot!.querySelectorAll('.parameter-table tbody tr')).toHaveLength(expectedCount);
  });

  it('flags a zero-byte file without losing the 55 other projects, then restores actions on refresh', async () => {
    const files = Array.from({ length: 55 }, (_, i) => ({
      ...project, filename: `model-${i}.3mf`, path: `SYNTHETIC_ONE/prints/cache/model-${i}.3mf`,
    }));
    const empty = { ...project, filename: 'empty.3mf', size: 0, size_human: 'stale', thumbnail_path: 'SYNTHETIC_ONE/prints/empty.png' };
    const callApi = vi.fn().mockResolvedValueOnce({ files: [files[0], empty, ...files.slice(1)] })
      .mockResolvedValueOnce({ files: [{ ...empty, size: 123, thumbnail_path: null }] });
    const fetchWithAuth = vi.fn().mockResolvedValue(new Response(slicedProject() as BodyInit));
    const card = new BambuDashboardCard();
    card.hass = fixtureHass({ language: 'de-AT', callApi, fetchWithAuth });
    document.body.append(card);
    const root = card.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelectorAll('.printer-card')).toHaveLength(2));
    [...root.querySelectorAll<HTMLButtonElement>('.tabs button')].find((b) => b.textContent!.includes('Letzte Dateien'))!.click();
    await vi.waitFor(() => expect(root.querySelectorAll('.file-row')).toHaveLength(56));
    const row = root.querySelectorAll('.file-row')[1];
    expect(row.textContent).toContain('empty.3mf');
    expect(row.textContent).toContain('Leere Datei (0 B)');
    expect(row.textContent).not.toContain('stale');
    expect(row.querySelectorAll('button:disabled')).toHaveLength(2);
    const enabled = () => [...root.querySelectorAll<HTMLButtonElement>('.file-actions button')].filter((button) => !button.disabled);
    expect(enabled()).toHaveLength(110);
    row.querySelectorAll<HTMLButtonElement>('button').forEach((button) => button.click());
    expect(fetchWithAuth).not.toHaveBeenCalled();
    expect(root.querySelector('.dialog')).toBeNull();
    root.querySelector<HTMLButtonElement>('.section-heading button')!.click();
    await vi.waitFor(() => expect(root.querySelectorAll('.file-row')).toHaveLength(1));
    expect(enabled()).toHaveLength(2);
    root.querySelector<HTMLButtonElement>('.file-actions .button')!.click();
    await vi.waitFor(() => expect(root.querySelector('.dialog select[aria-label="Zieldrucker"]')).not.toBeNull());
  });

  it('keeps a cached-project API failure visible in the file workspace', async () => {
    const card = new BambuDashboardCard();
    card.hass = fixtureHass({ callApi: vi.fn().mockRejectedValue(new Error('HTTP 404')) });
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.tabs button')].find((button) => button.textContent!.includes('Recent files'))!.click();
    await vi.waitFor(() => expect(card.shadowRoot!.textContent).toContain('HTTP 404'));
    expect(card.shadowRoot!.textContent).not.toContain('No cached projects are available.');
  });

  it('allows correcting AMS validation and keeps the selected target explicit', async () => {
    const hass = fixtureHass({
      callApi: vi.fn().mockResolvedValue({ files: [project] }),
      fetchWithAuth: vi.fn().mockResolvedValue(new Response(slicedProject() as BodyInit)),
    });
    hass.states['sensor.one_print_status'].state = 'idle';
    const card = new BambuDashboardCard();
    card.hass = hass;
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.tabs button')].find((button) => button.textContent!.includes('Recent files'))!.click();
    await vi.waitFor(() => expect(card.shadowRoot!.querySelector('.file-row')).not.toBeNull());
    card.shadowRoot!.querySelector<HTMLButtonElement>('.file-row button.button')!.click();
    await vi.waitFor(() => expect(card.shadowRoot!.querySelector('.dialog select[aria-label="Target printer"]')).not.toBeNull());
    const useAms = [...card.shadowRoot!.querySelectorAll<HTMLLabelElement>('.dialog label')].find((label) => label.textContent!.includes('Use AMS'))!.querySelector<HTMLInputElement>('input')!;
    useAms.click();
    await card.updateComplete;
    card.shadowRoot!.querySelector<HTMLButtonElement>('.dialog-footer .primary')!.click();
    await card.updateComplete;
    expect(card.shadowRoot!.textContent).toContain('Choose the AMS mapping');
    const mapping = card.shadowRoot!.querySelector<HTMLInputElement>('input[placeholder="0,1,2"]')!;
    mapping.value = '0';
    mapping.dispatchEvent(new Event('input', { bubbles: true }));
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector<HTMLButtonElement>('.dialog-footer .primary')!.disabled).toBe(false);
    const target = card.shadowRoot!.querySelector<HTMLSelectElement>('.dialog select[aria-label="Target printer"]')!;
    target.value = 'printer-two';
    target.dispatchEvent(new Event('change', { bubbles: true }));
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('.dialog-target')!.textContent).toContain('Studio A1');
    expect(card.shadowRoot!.querySelector('input[placeholder="0,1,2"]')).toBeNull();
  });

  it('hides HTTP 500 cover-image proxy errors behind the empty preview placeholder in overview and detail', async () => {
    const registry = fixtureRegistry();
    registry.entities.push({ entity_id: 'image.one_cover_image', device_id: 'printer-one', platform: 'bambu_lab', translation_key: 'cover_image', unique_id: 'SYNTHETIC_one_cover_image' });
    const fetchWithAuth = vi.fn().mockImplementation(async () => new Response('', { status: 500 }));
    const hass = fixtureHass({
      callWS: async <T>(message: Record<string, unknown>) => {
        if (message.type === 'config/device_registry/list') return registry.devices as T;
        if (message.type === 'config/entity_registry/list') return registry.entities as T;
        if (message.type === 'get_services') return {} as T;
        if (message.type === 'frontend/get_user_data') return { value: null } as T;
        throw new Error(`Unexpected request: ${String(message.type)}`);
      },
      fetchWithAuth,
    });
    hass.states['image.one_cover_image'] = { entity_id: 'image.one_cover_image', state: '2026-11-04T08:35:00Z', attributes: {} };
    const card = new BambuDashboardCard();
    card.hass = hass;
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    const workshopTile = [...card.shadowRoot!.querySelectorAll<HTMLElement>('.printer-card')].find((tile) => tile.textContent!.includes('Workshop A1'))!;
    const tilePreview = workshopTile.querySelector<BambuFileImage>('.project-preview bambu-dashboard-file-image')!;
    await vi.waitFor(() => expect(tilePreview.hasAttribute('empty')).toBe(true));
    expect(workshopTile.querySelector('.project-preview')!.textContent).toContain('No print preview available');
    expect(tilePreview.shadowRoot!.querySelector('.error')).toBeNull();

    [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.printer-link')].find((button) => button.textContent!.includes('Workshop A1'))!.click();
    await card.updateComplete;
    const jobCover = card.shadowRoot!.querySelector<BambuFileImage>('.job-cover')!;
    await vi.waitFor(() => expect(jobCover.hasAttribute('empty')).toBe(true));
    expect(jobCover.shadowRoot!.querySelector('.error')).toBeNull();
  });

  it('opens directly to the printer when only one is configured without overriding manual overview navigation', async () => {
    const hass = fixtureHass();
    const card = new BambuDashboardCard();
    card.setConfig({ type: 'custom:bambu-dashboard-card', discovery: 'selected', devices: ['printer-one'] });
    card.hass = hass;
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelector('.detail-grid')).not.toBeNull());
    expect(card.shadowRoot!.querySelector('h1')!.textContent).toBe('Workshop A1');

    const allPrinters = [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>('.sidebar button')].find((button) => button.textContent!.includes('All printers'))!;
    allPrinters.click();
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('.printer-grid')).not.toBeNull();
    expect(card.shadowRoot!.querySelector('.detail-grid')).toBeNull();

    card.hass = { ...hass, states: { ...hass.states } };
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('.printer-grid')).not.toBeNull();
    expect(card.shadowRoot!.querySelector('.detail-grid')).toBeNull();
  });

  it('supports default_device in config and the visual editor', async () => {
    const secondCard = new BambuDashboardCard();
    secondCard.setConfig({ type: 'custom:bambu-dashboard-card', default_device: 'printer-two' });
    secondCard.hass = fixtureHass();
    document.body.append(secondCard);
    await vi.waitFor(() => expect(secondCard.shadowRoot!.querySelector('.detail-grid')).not.toBeNull());
    expect(secondCard.shadowRoot!.querySelector('h1')!.textContent).toBe('Studio A1');
    secondCard.remove();

    const overviewCard = new BambuDashboardCard();
    overviewCard.setConfig({ type: 'custom:bambu-dashboard-card', discovery: 'selected', devices: ['printer-one'], default_device: 'overview' });
    overviewCard.hass = fixtureHass();
    document.body.append(overviewCard);
    await vi.waitFor(() => expect(overviewCard.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(1));
    expect(overviewCard.shadowRoot!.querySelector('.detail-grid')).toBeNull();
    overviewCard.remove();

    const editor = document.createElement('bambu-dashboard-card-editor') as BambuDashboardEditor;
    const emitted: CardConfig[] = [];
    editor.addEventListener('config-changed', (event) => emitted.push((event as CustomEvent<{ config: CardConfig }>).detail.config));
    editor.setConfig({ type: 'custom:bambu-dashboard-card' });
    editor.hass = fixtureHass();
    document.body.append(editor);
    await vi.waitFor(() => expect(editor.shadowRoot!.querySelector('select[aria-label="Opening view"] option[value="printer-two"]')).not.toBeNull());
    const select = editor.shadowRoot!.querySelector<HTMLSelectElement>('select[aria-label="Opening view"]')!;
    select.value = 'printer-two';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(emitted.at(-1)?.default_device).toBe('printer-two');

    select.value = 'auto';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(emitted.at(-1)?.default_device).toBeUndefined();
    expect('default_device' in (emitted.at(-1) || {})).toBe(false);
  });

  it('maps HA language codes and renders complete Danish translations', async () => {
    expect(languageFor('da')).toBe('da');
    expect(languageFor('da-DK')).toBe('da');
    expect(languageFor('zh-Hans')).toBe('zh');
    expect(languageFor('fr')).toBe('fr');

    const card = new BambuDashboardCard();
    card.hass = fixtureHass({ language: 'da-DK' });
    document.body.append(card);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    expect(card.shadowRoot!.textContent).toContain('Dit printværksted');
    expect(card.shadowRoot!.textContent).toContain('Din printfarm');
    expect(card.shadowRoot!.textContent).toContain('Alle printere');
  });
});

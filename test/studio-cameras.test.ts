import { afterEach, describe, expect, it, vi } from 'vitest';
import { BambuDashboardCard } from '../src/card';
import { parseStudioPreference } from '../src/domain/cameras';
import { fixtureHass } from './fixtures';

const key = 'bambu_dashboard.studio_cameras.v1.printers';
const config = { type: 'custom:bambu-dashboard-card', studio_camera: 'camera.front' };
const pad = { up: 'button.tilt_up', down: 'button.tilt_down', left: 'button.pan_left', right: 'button.pan_right' };
afterEach(() => document.body.replaceChildren());

function setup() {
  const saved = new Map<string, unknown>();
  const base = fixtureHass();
  const callWS = vi.fn(async (msg: Record<string, unknown>) => {
    if (msg.type === 'frontend/get_user_data') return { value: saved.get(String(msg.key)) ?? null };
    if (msg.type === 'frontend/set_user_data') {
      saved.set(String(msg.key), structuredClone(msg.value));
      return;
    }
    return base.callWS(msg);
  });
  const hass = fixtureHass({ callWS: callWS as typeof base.callWS, callService: vi.fn() });
  for (const id of ['front', 'side']) {
    const entity = 'camera.' + id;
    hass.states[entity] = { entity_id: entity, state: 'idle', attributes: { friendly_name: id, supported_features: 2 } };
  }
  const card = new BambuDashboardCard();
  card.setConfig(config);
  card.hass = hass;
  document.body.append(card);
  const root = card.shadowRoot!;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const click = async (selector: string) => { find(selector).click(); await card.updateComplete; };
  const choose = async () => {
    const select = find('.studio-picker select') as HTMLSelectElement;
    select.value = 'camera.side';
    select.dispatchEvent(new Event('change'));
    await card.updateComplete;
  };
  const input = (name: string) => {
    const field = find('.studio-picker input') as HTMLInputElement;
    field.value = name;
    field.dispatchEvent(new Event('input'));
  };
  const ready = () => vi.waitFor(() => expect(find('.studio-add')).toHaveProperty('disabled', false));
  const done = () => vi.waitFor(() => expect(root.querySelector('.studio-picker')).toBeNull());
  return { saved, callWS, hass, card, root, find, click, choose, input, ready, done };
}

describe('studio cameras', () => {
  it('only shows the shared switch to admins editing a streaming camera and leaves the title draft alone', async () => {
    const { ready, card, hass, find, click, saved, callWS, input } = setup();
    await ready();
    await click('.studio-edit');
    const toggle = () => find('.studio-picker [role=switch]');
    expect(find('bambu-camera-preload')).toBeNull();
    hass.states['camera.front'].attributes.supported_features = 0;
    card.hass = { ...hass, user: { is_admin: true } };
    await card.updateComplete;
    expect(find('bambu-camera-preload')).toBeNull();
    expect(callWS.mock.calls.some(([m]) => String(m.type).startsWith('camera/'))).toBe(false);
    const prefs = (preload_stream: boolean) => ({ preload_stream, orientation: 3 });
    callWS.mockResolvedValueOnce(prefs(false));
    hass.states['camera.front'].attributes.supported_features = 2;
    card.hass = { ...card.hass! };
    await vi.waitFor(() => expect(toggle()?.getAttribute('aria-checked')).toBe('false'));
    expect(callWS).toHaveBeenLastCalledWith({ type: 'camera/get_prefs', entity_id: 'camera.front' });
    input('Draft');
    let finish!: (value: unknown) => void;
    callWS.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    toggle().click();
    toggle().click();
    expect(callWS.mock.calls.filter(([m]) => m.type === 'camera/update_prefs')).toEqual([
      [{ type: 'camera/update_prefs', entity_id: 'camera.front', preload_stream: true }],
    ]);
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    finish(prefs(true));
    await vi.waitFor(() => expect(toggle().getAttribute('aria-checked')).toBe('true'));
    expect(find('.studio-picker input')).toHaveProperty('value', 'Draft');
    await click('.studio-picker .icon-button');
    expect(saved.size).toBe(0);
    callWS.mockResolvedValueOnce(prefs(true));
    await click('.studio-edit');
    await vi.waitFor(() => expect(toggle()?.getAttribute('aria-checked')).toBe('true'));
    callWS.mockResolvedValueOnce(prefs(false));
    toggle().click();
    await vi.waitFor(() => expect(toggle().getAttribute('aria-checked')).toBe('false'));
    expect(callWS).toHaveBeenLastCalledWith({ type: 'camera/update_prefs', entity_id: 'camera.front', preload_stream: false });
  });

  it('does not guess the shared preference on malformed responses or failed writes, and retries with a read', async () => {
    const { ready, card, hass, find, click, callWS } = setup();
    await ready();
    card.hass = { ...hass, user: { is_admin: true } };
    callWS.mockResolvedValueOnce({ orientation: 1 });
    await click('.studio-edit');
    await vi.waitFor(() => expect(find('bambu-camera-preload [role=alert]')).not.toBeNull());
    expect(find('[role=switch]')).toBeNull();
    callWS.mockResolvedValueOnce({ preload_stream: false });
    await click('bambu-camera-preload .banner button');
    await vi.waitFor(() => expect(find('[role=switch]')?.getAttribute('aria-checked')).toBe('false'));
    callWS.mockRejectedValueOnce(new Error('Update denied'));
    await click('[role=switch]');
    await vi.waitFor(() => expect(find('bambu-camera-preload [role=alert]')?.textContent).toContain('Update denied'));
    expect(find('[role=switch]').getAttribute('aria-checked')).toBe('false');
    callWS.mockResolvedValueOnce({ preload_stream: true });
    await click('bambu-camera-preload .banner button');
    await vi.waitFor(() => expect(find('[role=switch]').getAttribute('aria-checked')).toBe('true'));
    expect(callWS).toHaveBeenLastCalledWith({ type: 'camera/get_prefs', entity_id: 'camera.front' });
  });

  it('ignores a late preference from an editor closed before loading', async () => {
    const { ready, card, hass, find, click, callWS } = setup();
    await ready();
    card.hass = { ...hass, user: { is_admin: true } };
    let finish!: (value: unknown) => void;
    const first = new Promise((resolve) => { finish = resolve; });
    callWS.mockReturnValueOnce(first);
    await click('.studio-edit');
    await vi.waitFor(() => expect(find('bambu-camera-preload [role=status]')).not.toBeNull());
    await click('.studio-picker .icon-button');
    callWS.mockResolvedValueOnce({ preload_stream: false });
    await click('.studio-edit');
    await vi.waitFor(() => expect(find('[role=switch]')?.getAttribute('aria-checked')).toBe('false'));
    finish({ preload_stream: true });
    await first;
    await card.updateComplete;
    expect(find('[role=switch]').getAttribute('aria-checked')).toBe('false');
  });

  it('offers no implicit motor control and sends one command per explicit direction', async () => {
    const { ready, hass, card, root, click } = setup();
    await ready();
    expect(root.querySelector('bambu-pan-tilt')).toBeNull();
    for (const id of Object.values(pad)) hass.states[id] = { entity_id: id, state: 'unknown', attributes: {} };
    card.setConfig({ ...config, studio_ptz: { 'camera.front': pad } });
    await card.updateComplete;
    await vi.waitFor(() => expect(root.querySelectorAll('[data-step]')).toHaveLength(4));
    for (const [step, id] of Object.entries(pad)) {
      await click(`[data-step="${step}"]`);
      expect(hass.callService).toHaveBeenLastCalledWith('button', 'press', { entity_id: id });
    }
    expect(hass.callService).toHaveBeenCalledTimes(4);
    hass.states[pad.up] = { ...hass.states[pad.up], state: 'unavailable' };
    card.hass = { ...hass };
    await vi.waitFor(() => expect(root.querySelectorAll('[data-step][disabled]')).toHaveLength(4));
    await click('[data-step=left]');
    expect(hass.callService).toHaveBeenCalledTimes(4);
  });

  it('blocks overlapping steps and reports a rejection without retry', async () => {
    const { ready, hass, card, root, find } = setup();
    await ready();
    for (const id of Object.values(pad)) hass.states[id] = { entity_id: id, state: 'unknown', attributes: {} };
    let fail!: (reason: Error) => void;
    vi.mocked(hass.callService).mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    card.setConfig({ ...config, studio_ptz: { 'camera.front': pad } });
    await vi.waitFor(() => expect(root.querySelector('[data-step=right]')).not.toBeNull());
    find('[data-step=right]').click();
    find('[data-step=down]').click();
    fail(new Error('Motor unavailable'));
    await vi.waitFor(() => expect(find('.ptz-error')?.textContent).toContain('Motor unavailable'));
    expect(hass.callService).toHaveBeenCalledExactlyOnceWith('button', 'press', { entity_id: pad.right });
  });

  it('rejects duplicated, missing and non-button motor targets, including duplicates across cameras', () => {
    const card = new BambuDashboardCard();
    for (const up of ['switch.reset', pad.left, '']) {
      expect(() => card.setConfig({ ...config, studio_ptz: { 'camera.front': { ...pad, up } } })).toThrow(/studio_ptz/);
    }
    expect(() => card.setConfig({ ...config, studio_ptz: { 'camera.front': pad, 'camera.side': pad } })).toThrow(/studio_ptz/);
  });

  it('previews before adding, persists a trimmed alias, then edits and removes without changing printers', async () => {
    const { saved, root, click, choose, input, find, hass, ready, done, card } = setup();
    await ready();
    const first = find('.studio-camera bambu-dashboard-camera');
    await click('.studio-add');
    expect(root.querySelectorAll('.studio-picker option')).toHaveLength(2);
    expect(find('.studio-picker select').textContent).not.toContain('front');
    expect(find('.studio-picker select').textContent).not.toContain('one_camera');
    await choose();
    expect(find('.studio-preview bambu-dashboard-camera')).toHaveProperty('entity', 'camera.side');
    expect(root.querySelectorAll('.studio-camera')).toHaveLength(1);
    input(' Side view ');
    expect(saved.size).toBe(0);
    await click('.studio-picker [type=submit]');
    await done();
    expect(saved.get(key)).toEqual({ version: 1, cameras: [{ entityId: 'camera.front' }, { entityId: 'camera.side', name: 'Side view' }] });
    expect(root.querySelectorAll('.studio-camera')).toHaveLength(2);
    expect(find('.studio-camera bambu-dashboard-camera')).toBe(first);
    expect(new Set([...root.querySelectorAll('.studio-toggle')].map((b) => b.getAttribute('popovertarget'))).size).toBe(2);
    await click('.studio-add');
    expect(find('.studio-picker').textContent).toContain('All external cameras have been added');
    expect(find('.studio-picker a').getAttribute('href')).toBe('/config/integrations/dashboard');
    await click('.studio-picker .icon-button');
    await click('.studio-camera:last-child .studio-edit');
    input('Side table');
    await click('.studio-picker [type=submit]');
    await done();
    expect(find('.studio-camera:last-child h2').textContent).toContain('Side table');
    expect(hass.states['camera.side'].attributes.friendly_name).toBe('side');
    for (const count of [2, 1]) {
      await click('.studio-edit');
      await click('.studio-remove');
      expect(root.querySelectorAll('.studio-camera')).toHaveLength(count);
      await click('.studio-picker [type=submit]');
      await done();
    }
    expect(saved.get(key)).toEqual({ version: 1, cameras: [] });
    card.remove();
    document.body.append(card);
    await ready();
    expect(root.querySelector('.studio-camera')).toBeNull();
    expect(saved.size).toBe(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it('retains a failed draft, blocks vanished sources and cancels without a write', async () => {
    const { saved, find, ready, click, choose, input, card, hass, callWS } = setup();
    await ready();
    await click('.studio-add');
    await choose();
    input('My title');
    callWS.mockRejectedValueOnce(new Error('Access denied'));
    await click('.studio-picker [type=submit]');
    await vi.waitFor(() => expect(find('.studio-picker [role=alert]').textContent).toContain('Access denied'));
    expect(find('.studio-picker input')).toHaveProperty('value', 'My title');
    delete hass.states['camera.side'];
    card.hass = { ...hass };
    await card.updateComplete;
    expect(find('.studio-preview bambu-dashboard-camera')).toBeNull();
    expect(find('.studio-picker [type=submit]')).toBeNull();
    await click('.studio-picker .icon-button');
    expect(saved.size).toBe(0);
    expect(find('.studio-camera h2').textContent).toContain('front');
  });

  it('surfaces malformed saved data and supports retry instead of overwriting it', async () => {
    const { saved, find, click, ready } = setup();
    saved.set(key, { version: 2, cameras: [] });
    await vi.waitFor(() => expect(find('.fleet-toolbar [role=alert]')?.textContent).toContain('Invalid studio camera'));
    expect(find('.studio-add')).toHaveProperty('disabled', true);
    saved.set(key, { version: 1, cameras: [{ entityId: 'camera.side', name: 'Restored' }] });
    await click('.fleet-toolbar .banner button');
    await ready();
    expect(find('.studio-camera h2').textContent).toContain('Restored');
    for (const cameras of [[{ entityId: 'rtsp://example.com/' }], [{ entityId: 'camera.x', name: 8 }],
      [{ entityId: 'camera.x' }, { entityId: 'camera.x' }]]) {
      expect(() => parseStudioPreference({ version: 1, cameras })).toThrow();
    }
  });

  it('does not apply a delayed save after the dashboard changes', async () => {
    const { saved, find, click, input, ready, hass, card, callWS } = setup();
    await ready();
    await click('.studio-edit');
    input('Old dashboard');
    let finish!: () => void;
    callWS.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    await click('.studio-picker [type=submit]');
    expect(callWS).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'frontend/set_user_data', key }));
    saved.set('bambu_dashboard.studio_cameras.v1.another', { version: 1, cameras: [{ entityId: 'camera.side' }] });
    card.hass = { ...hass, panelUrl: 'another' };
    await card.updateComplete;
    await ready();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(find('.studio-picker')).toBeNull();
    expect(find('.studio-camera h2').textContent).toContain('side');
  });
});

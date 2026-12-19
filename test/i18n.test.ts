import { afterEach, describe, expect, it, vi } from 'vitest';
import { BambuDashboardCard } from '../src/card';
import type { BambuDashboardEditor } from '../src/editor';
import { catalogs, languageFor, languages } from '../src/ui/i18n';
import { fixtureHass } from './fixtures';

afterEach(() => document.body.replaceChildren());

describe('language packs', () => {
  it('keeps every catalog complete, with unique saved notification titles and intact placeholders', () => {
    const keys = Object.keys(catalogs.en.messages).sort();
    const titles = new Set<string>();
    for (const lang of languages) {
      const messages = catalogs[lang].messages;
      expect(languageFor(lang)).toBe(lang);
      expect(Object.keys(messages).sort(), lang).toEqual(keys);
      expect(Object.values(messages).every((v) => v.trim().length > 0), lang).toBe(true);
      expect(new Set([messages.pauseAction, messages.resumeAction, messages.stopAction]).size, lang).toBe(3);
      expect(messages.completedMessage.match(/\{[^}]+\}/g)?.sort(), lang).toEqual(['{printer}', '{project}']);
      expect(messages.testMessage.match(/\{[^}]+\}/g), lang).toEqual(['{printer}']);
      expect(messages.completedMessage.replace(/\{printer\}|\{project\}/g, ''), lang).not.toMatch(/[{}]/);
      expect(messages.notifyNoAlarmTarget, lang).toContain('notify.mobile_app_*');
      expect(messages.notifyAlarmHelp, lang).toContain('alarm_stream');
      expect(messages.noPrinters, lang).toContain('ha_creality_ws');
      expect(messages.emptyCacheFile, lang).toContain('0 B');
      titles.add(messages.completedTitle);
    }
    expect(titles.size).toBe(languages.length);
  });

  it.each([
    ['de-AT', 'de'], ['DE_ch', 'de'], ['zh-TW', 'zh-Hant'], ['zh-Hant-HK', 'zh-Hant'],
    ['zh-Hans', 'zh'], ['sr-Latn-RS', 'sr-Latn'], ['pt-BR', 'pt'], ['es-419', 'es'],
    ['en-GB', 'en'], ['gsw', 'de'], ['nn', 'nb'], ['xx-XX', 'en'],
  ])('maps %s to %s', (tag, code) => expect(languageFor(tag)).toBe(code));

  it('follows HA, then honors the visual editor override and updates reading direction', async () => {
    const hass = fixtureHass({ language: 'ar' });
    const card = new BambuDashboardCard();
    card.hass = hass;
    const editor = BambuDashboardCard.getConfigElement() as BambuDashboardEditor;
    editor.hass = hass;
    editor.setConfig({ type: 'custom:bambu-dashboard-card' });
    editor.addEventListener('config-changed', (event) => card.setConfig((event as CustomEvent).detail.config));
    document.body.append(card, editor);
    await vi.waitFor(() => expect(card.shadowRoot!.querySelectorAll('.printer-card')).toHaveLength(2));
    expect(card.shadowRoot!.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull();
    const select = editor.shadowRoot!.querySelector<HTMLSelectElement>('select')!;
    expect(select.options.length).toBe(languages.length + 1);
    expect(select.querySelector('option[value="de"]')?.textContent).toBe('Deutsch');
    select.value = 'de';
    select.dispatchEvent(new Event('change'));
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('[lang="de"][dir="ltr"] h1')?.textContent).toBe('Deine Druckwerkstatt');
  });
});

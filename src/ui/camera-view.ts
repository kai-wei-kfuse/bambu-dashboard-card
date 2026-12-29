import { html } from 'lit';
import type { CameraSource } from '../domain/cameras';
import type { HomeAssistant } from '../ha/types';
import { text } from './i18n';
import type { Language } from './i18n';
import { icon } from './icons';
import './media';

export function cameraStatus(language: Language, source: CameraSource): string {
  return text(language, source.status === 'missing' ? source.external ? 'cameraMissing' : 'cameraBuiltinMissing' : source.status);
}

export function cameraPicture(hass: HomeAssistant, source: CameraSource, language: Language) {
  if (source.status !== 'ready') {
    return html`<div class="camera-source-message" role="status">${icon('camera')}<span>${cameraStatus(language, source)}</span><small>${source.name}</small></div>`;
  }
  return html`<bambu-dashboard-camera .hass=${hass} .entity=${source.entityId!} .language=${language}></bambu-dashboard-camera>`;
}

export function cameraSetup(language: Language, allAdded = false) {
  return html`<div class="camera-setup-empty">
    <b>${text(language, allAdded ? 'studioAllAdded' : 'cameraNone')}</b>
    <p>${text(language, 'cameraSetupHelp')}</p>
    <a href="/config/integrations/dashboard" target="_blank" rel="noopener">${text(language, 'cameraSetupLink')} ↗</a>
  </div>`;
}

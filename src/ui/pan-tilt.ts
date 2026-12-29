import { LitElement, html, nothing } from 'lit';
import { directions, panTiltReady } from '../domain/cameras';
import type { CameraSource, Direction, PanTiltButtons } from '../domain/cameras';
import { asError } from '../ha/catalog';
import type { HomeAssistant, RegistrySnapshot } from '../ha/types';
import { text } from './i18n';
import type { Language } from './i18n';
import { icon } from './icons';

export class BambuPanTilt extends LitElement {
  static properties = {
    hass: { attribute: false }, registry: { attribute: false }, source: { attribute: false },
    buttons: { attribute: false }, language: {}, _busy: { state: true }, _error: { state: true },
  };
  hass!: HomeAssistant;
  registry!: RegistrySnapshot;
  source!: CameraSource;
  buttons!: PanTiltButtons;
  language: Language = 'en';
  private _busy?: Direction;
  private _error = '';

  protected createRenderRoot(): HTMLElement { return this; }

  private get available(): boolean {
    return this.source.status === 'ready' && panTiltReady(this.buttons, this.hass.states, this.registry);
  }

  private async step(direction: Direction): Promise<void> {
    if (this._busy || !this.available) return;
    const target = this.buttons[direction];
    this._busy = direction;
    this._error = '';
    try {
      await this.hass.callService('button', 'press', { entity_id: target });
    } catch (error) {
      this._error = asError(error).message;
    } finally {
      this._busy = undefined;
    }
  }

  protected render() {
    const ready = this.available;
    return html`<div role="group" class="pan-tilt" dir="ltr" aria-label=${this.source.name} aria-busy=${Boolean(this._busy)}>
      ${directions.map((direction) => html`<button type="button" class="icon-button" data-step=${direction}
        aria-label=${text(this.language, direction)} title=${text(this.language, direction)}
        ?disabled=${!ready || Boolean(this._busy)}
        @keydown=${(event: KeyboardEvent) => { if (event.repeat) event.preventDefault(); }}
        @click=${() => void this.step(direction)}>${icon('arrow')}</button>`)}
    </div>
    ${this._error ? html`<div class="ptz-error" role="alert">${text(this.language, 'commandFailed')}: ${this._error}</div>`
      : !ready ? html`<small role="status">${text(this.language, 'controls')} · ${text(this.language, 'unavailable')}</small>` : nothing}`;
  }
}

customElements.define('bambu-pan-tilt', BambuPanTilt);

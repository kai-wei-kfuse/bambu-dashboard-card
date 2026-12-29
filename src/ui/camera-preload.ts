import { LitElement, html, nothing } from 'lit';
import { asError } from '../ha/catalog';
import { cameraPreload } from '../ha/cameras';
import type { HomeAssistant } from '../ha/types';
import { text, type Language } from './i18n';

export class BambuCameraPreload extends LitElement {
  static properties = {
    hass: { attribute: false }, entity: {}, language: {},
    _enabled: { state: true }, _busy: { state: true }, _error: { state: true },
  };
  hass!: HomeAssistant;
  entity = '';
  language: Language = 'en';
  private _enabled?: boolean;
  private _busy = false;
  private _error = '';
  private session?: { connection: object; entity: string };

  protected createRenderRoot(): HTMLElement { return this; }
  connectedCallback(): void { super.connectedCallback(); this.requestUpdate(); }
  disconnectedCallback(): void { super.disconnectedCallback(); this.session = undefined; }

  protected willUpdate(): void {
    if (!this.isConnected || !this.hass || !this.entity) return;
    if (this.session?.connection === this.hass.connection && this.session.entity === this.entity) return;
    this.session = { connection: this.hass.connection, entity: this.entity };
    this._enabled = undefined;
    this._busy = false;
    void this.sync();
  }

  private async sync(enabled?: boolean): Promise<void> {
    if (!this.session || this._busy) return;
    const session = this.session;
    this._busy = true;
    this._error = '';
    try {
      const actual = await cameraPreload(this.hass, session.entity, enabled);
      if (this.session === session) this._enabled = actual;
    } catch (error) {
      if (this.session === session) this._error = asError(error).message;
    } finally {
      if (this.session === session) this._busy = false;
    }
  }

  protected render() {
    const label = text(this.language, 'preloadStream');
    return html`<div class="preload-row">
        <b>${label}</b>
        ${this._busy ? html`<span role="status">${text(this.language, this._enabled === undefined ? 'loading' : 'saving')}</span>` : nothing}
        ${this._enabled === undefined ? nothing : html`<button type="button" role="switch" aria-label=${label}
          aria-checked=${String(this._enabled)} ?disabled=${this._busy || !!this._error}
          @click=${() => void this.sync(!this._enabled)}></button>`}
      </div>
      <p class="helper">${text(this.language, 'preloadHelp')}</p>
      ${this._error ? html`<div role="alert" class="banner error">
        <span class="copy">${this._error}</span>
        <button class="button small" type="button" @click=${() => void this.sync()}>${text(this.language, 'retry')}</button>
      </div>` : nothing}`;
  }
}

customElements.define('bambu-camera-preload', BambuCameraPreload);

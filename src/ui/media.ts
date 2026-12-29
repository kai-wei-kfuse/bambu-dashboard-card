import { LitElement, css, html, nothing } from 'lit';
import type { PropertyValues } from 'lit';
import type { HomeAssistant, NativeCard } from '../ha/types';
import { asError } from '../ha/catalog';
import { fileApiPath } from '../domain/projects';
import { supportsStream } from '../domain/cameras';
import { text, type Language } from './i18n';

export class BambuCamera extends LitElement {
  static properties = {
    hass: { attribute: false }, entity: {}, language: {},
    _error: { state: true }, _visible: { state: true }, _status: { state: true },
  };
  static styles = css`
    :host { display: block; position: relative; height: 100%; min-height: 180px; overflow: hidden;
      background: #111c1b; --ha-card-background: #111c1b; --card-background-color: #111c1b; }
    hui-picture-entity-card { height: 100%; --ha-card-border-width: 0; --ha-card-border-radius: 0; }
    .message { display: grid; place-content: center; height: 100%; padding: 24px; text-align: center; font-size: 13px; }
    .error { color: var(--error-color, #d25454); overflow-wrap: anywhere; }
    .loading { pointer-events: none; position: absolute; inset: 0; display: grid; place-items: center; }
    .loading span { display: inline-flex; gap: 8px; align-items: center; padding: 7px 12px; font-size: 12px;
      border-radius: 18px; background: #0b181ccc; color: white; }
    .corner { inset: 8px auto auto 8px; }
    .loading:not(.failed) span::before { content: ''; width: 12px; height: 12px; border: 2px solid #ffffff55;
      border-top-color: white; border-radius: 50%; animation: rotate 1s linear infinite; }
    @keyframes rotate { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .loading span::before { animation: none; } }
  `;
  hass?: HomeAssistant;
  entity = '';
  language: Language = 'en';
  private _error = '';
  private _visible = false;
  private _status: 'connecting' | 'unavailable' | 'ready' = 'ready';
  private observer?: IntersectionObserver;
  private card?: NativeCard;
  private session?: AbortController;
  private streaming = false;

  connectedCallback(): void {
    super.connectedCallback();
    this.observer = new IntersectionObserver(([entry]) => {
      if (!this.isConnected) return;
      this._visible = entry.isIntersecting;
      if (!entry.isIntersecting) {
        const { width, height } = entry.boundingClientRect;
        if (this.card && width > 0 && height > 0) this.style.aspectRatio = `${width} / ${height}`;
        this.reset();
      }
    });
    this.observer.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
    this._visible = false;
    this.reset();
  }

  private reset(): void {
    this.session?.abort();
    this.session = undefined;
    this.card = undefined;
    this._error = '';
    this._status = 'ready';
  }

  protected willUpdate(changes: PropertyValues): void {
    const previous = changes.get('hass') as HomeAssistant | undefined;
    const streaming = supportsStream(this.hass?.states[this.entity]);
    if (changes.has('entity') || streaming !== this.streaming ||
        (changes.has('hass') && previous?.connection !== this.hass?.connection)) {
      this.reset();
      this.style.aspectRatio = '';
      this.streaming = streaming;
    }
  }

  protected updated(): void {
    if (!this._visible || !this.isConnected) return;
    if (this.card) this.card.hass = this.hass;
    else if (!this.session && this.entity && this.hass && !this._error) void this.load();
  }

  private async load(): Promise<void> {
    this.session = new AbortController();
    const { signal } = this.session;
    try {
      if (!window.loadCardHelpers) throw new Error('Home Assistant card helpers are unavailable.');
      const helpers = await window.loadCardHelpers();
      if (signal.aborted) return;
      const card = helpers.createCardElement({
        type: 'picture-entity', entity: this.entity, camera_view: this.streaming ? 'live' : 'auto',
        show_name: false, show_state: false,
      });
      if (this.streaming) {
        // HA owns both the live stream and its poster. Observe the native player without fetching a second image.
        this._status = 'connecting';
        card.addEventListener('camera-stream-status-changed', (event) => {
          const state = (event as CustomEvent).detail;
          this._status = state.unavailable || state.disconnected ? 'unavailable' : state.connecting ? 'connecting' : 'ready';
        }, { signal });
        card.addEventListener('load', () => { this._status = 'ready'; }, { signal });
      }
      card.hass = this.hass;
      this.card = card;
      this.requestUpdate();
    } catch (error) {
      if (!signal.aborted) this._error = asError(error).message;
    }
  }

  protected render() {
    if (!this._visible) return nothing;
    if (this._error) return html`<div class="message error" role="alert">${this._error}</div>`;
    const failed = this._status === 'unavailable';
    return html`${this.card ?? nothing}
      ${this.card && this._status === 'ready' ? nothing : html`
        <div class="loading ${this.card ? 'corner' : ''} ${failed ? 'failed' : ''}" role="status">
          <span>${text(this.language, failed ? 'unavailable' : 'loading')}</span>
        </div>`}`;
  }
}

export class BambuFileImage extends LitElement {
  static properties = { hass: { attribute: false }, path: {}, entity: {}, version: {}, empty: { type: Boolean, reflect: true }, _url: { state: true }, _error: { state: true } };
  static styles = css`:host{display:block;width:100%;height:100%} img{display:block;width:100%;height:100%;object-fit:contain} .error{font-size:11px;padding:10px;color:var(--error-color,#d25454)}`;
  hass?: HomeAssistant;
  path = '';
  entity = '';
  version = '';
  empty = false;
  private _url = '';
  private _error = '';
  private request?: AbortController;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) void this.load();
  }

  protected updated(changes: PropertyValues): void {
    const previousHass = changes.get('hass') as HomeAssistant | undefined;
    const connectionChanged = changes.has('hass') && previousHass?.connection !== this.hass?.connection;
    if (changes.has('path') || changes.has('entity') || changes.has('version') || connectionChanged) void this.load();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.request?.abort();
    if (this._url) URL.revokeObjectURL(this._url);
    this._url = '';
  }

  private async load(): Promise<void> {
    this.request?.abort();
    if (this._url) URL.revokeObjectURL(this._url);
    this._url = '';
    this._error = '';
    this.empty = false;
    if ((!this.path && !this.entity) || !this.hass) return;
    const request = this.request = new AbortController();
    try {
      if (this.entity && !/^image\.[a-z0-9_]+$/.test(this.entity)) throw new Error('Expected an HA image entity.');
      const basePath = this.entity ? `/api/image_proxy/${encodeURIComponent(this.entity)}` : fileApiPath(this.path);
      const requestPath = this.version ? `${basePath}?v=${encodeURIComponent(this.version)}` : basePath;
      const response = await this.hass.fetchWithAuth(requestPath, { signal: request.signal });
      if (!response.ok) {
        if (this.entity && (response.status === 500 || response.status === 404)) {
          if (!request.signal.aborted) this.empty = true;
          return;
        }
        throw new Error(`Image: HTTP ${response.status}`);
      }
      const blob = await response.blob();
      if (this.entity && blob.size === 0) {
        if (!request.signal.aborted) this.empty = true;
        return;
      }
      if (!request.signal.aborted) this._url = URL.createObjectURL(blob);
    } catch (error) {
      if (!request.signal.aborted) this._error = asError(error).message;
    }
  }

  protected render() {
    if (this._url) return html`<img src=${this._url} alt="Project preview"/>`;
    if (this._error) return html`<span class="error">${this._error}</span>`;
    return this.empty ? html`<slot></slot>` : nothing;
  }
}

customElements.define('bambu-dashboard-camera', BambuCamera);
customElements.define('bambu-dashboard-file-image', BambuFileImage);

import { html, nothing } from 'lit';
import type { LitElement, ReactiveController } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { cameraSource, externalCameras } from '../domain/cameras';
import type { StudioCamera, StudioPreference } from '../domain/cameras';
import { asError } from '../ha/catalog';
import { StudioCameraClient } from '../ha/cameras';
import type { CardConfig, HomeAssistant, RegistrySnapshot } from '../ha/types';
import './pan-tilt';
import './camera-preload';
import { cameraPicture, cameraSetup, cameraStatus } from './camera-view';
import { text } from './i18n';
import type { Language, Message } from './i18n';
import { icon } from './icons';

interface Draft { editing: boolean; removing?: boolean; entityId: string; name: string }
interface Session { connection: object; panel: string; client: StudioCameraClient }

export class StudioCameras implements ReactiveController {
  private session?: Session;
  // undefined: not loaded; null: use the shared dashboard default; []: deliberately empty.
  private preference?: StudioPreference | null;
  private draft?: Draft;
  private error = '';
  private saving = false;

  constructor(private host: LitElement & { hass?: HomeAssistant }) {
    host.addController(this);
  }

  hostDisconnected(): void { this.session = undefined; }

  hostUpdate(): void {
    const hass = this.host.hass;
    if (!hass || (this.session?.connection === hass.connection && this.session.panel === hass.panelUrl)) return;
    this.session = { connection: hass.connection, panel: hass.panelUrl, client: new StudioCameraClient(hass, hass.panelUrl) };
    this.preference = undefined;
    this.draft = undefined;
    this.saving = false;
    void this.load(this.session);
  }

  hostUpdated(): void {
    const dialog = this.host.renderRoot.querySelector<HTMLDialogElement>('.studio-picker');
    if (dialog && !dialog.open) dialog.showModal();
    if (!dialog) this.draft = undefined;
  }

  private async load(session: Session): Promise<void> {
    this.error = '';
    this.host.requestUpdate();
    try {
      const preference = await session.client.load();
      if (this.session === session) this.preference = preference;
    } catch (error) {
      if (this.session === session) this.error = asError(error).message;
    } finally {
      if (this.session === session) this.host.requestUpdate();
    }
  }

  private edit(draft?: Draft): void {
    if (this.saving) return;
    this.draft = draft;
    this.error = '';
    this.host.requestUpdate();
  }

  private async save(cameras: StudioCamera[]): Promise<void> {
    if (this.saving || !this.session) return;
    const session = this.session;
    this.saving = true;
    this.error = '';
    this.host.requestUpdate();
    try {
      const preference = await session.client.save(cameras);
      if (this.session !== session) return;
      this.preference = preference;
      this.draft = undefined;
    } catch (error) {
      if (this.session === session) this.error = asError(error).message;
    } finally {
      if (this.session === session) {
        this.saving = false;
        this.host.requestUpdate();
      }
    }
  }

  render(language: Language, registry: RegistrySnapshot, config: CardConfig) {
    const defaultEntity = config.studio_camera;
    const t = (key: Message) => text(language, key);
    const hass = this.host.hass!;
    const cameras: StudioCamera[] | undefined = this.preference === null ? (defaultEntity ? [{ entityId: defaultEntity }] : []) : this.preference?.cameras;
    const actions = html`
      ${this.error && !this.draft ? html`<div class="banner error" role="alert">
        <span class="copy">${t('cameraLoadError')}: ${this.error}</span>
        <button class="button small" @click=${() => void this.load(this.session!)}>${t('retry')}</button>
      </div>` : nothing}
      <button class="button small studio-add" ?disabled=${!cameras || this.saving}
        @click=${() => this.edit({ editing: false, entityId: '', name: '' })}>${icon('cameraAdd')}${t('studioAdd')}</button>
      ${this.draft && cameras ? this.picker(this.draft, cameras, registry, language) : nothing}`;
    const tiles = cameras ? repeat(cameras, (item) => item.entityId, (item) => {
      const source = cameraSource(item.entityId, true, hass.states, registry);
      const name = item.name || source.name;
      const id = `studio-${item.entityId}`;
      const buttons = config.studio_ptz?.[item.entityId];
      return html`<article class="panel studio-camera">
        <div class="studio-view" id=${id} popover="auto">
          <div class="panel-head"><h2>${icon('camera')} ${name}</h2>
            <button class="icon-button studio-edit" aria-label=${t('studioEdit') + ' · ' + name} title=${t('studioEdit')}
              ?disabled=${this.saving} @click=${() => this.edit({ editing: true, entityId: item.entityId, name: item.name || '' })}>${icon('edit')}</button>
            <button class="button small studio-toggle" popovertarget=${id}>
              <span class="studio-expand">${icon('expand')}${t('layoutExpand')}</span>
              <span class="studio-close">${icon('close')}${t('close')}</span>
            </button>
          </div>
          <div class="camera-large" inert>${cameraPicture(hass, source, language)}</div>
          ${buttons ? html`<bambu-pan-tilt .hass=${hass} .registry=${registry} .language=${language}
            .source=${source} .buttons=${buttons}></bambu-pan-tilt>` : nothing}
        </div>
      </article>`;
    }) : nothing;
    return { actions, tiles };
  }

  private picker(draft: Draft, cameras: StudioCamera[], registry: RegistrySnapshot, language: Language) {
    const t = (key: Message) => text(language, key);
    const hass = this.host.hass!;
    const external = externalCameras(hass.states, registry);
    const used = new Set(cameras.map((item) => item.entityId));
    const options = external.filter((source) => !used.has(source.entityId!));
    const source = draft.entityId ? cameraSource(draft.entityId, true, hass.states, registry) : undefined;
    const selectable = options.some((option) => option.entityId === draft.entityId);
    const title = t(draft.editing ? 'studioEdit' : 'studioAdd');
    const submit = (event: Event) => {
      event.preventDefault();
      if (draft.removing) {
        void this.save(cameras.filter((item) => item.entityId !== draft.entityId));
        return;
      }
      if (!draft.editing && !selectable) return;
      const item = { entityId: draft.entityId, name: draft.name.trim() };
      void this.save(draft.editing ? cameras.map((c) => c.entityId === draft.entityId ? item : c) : [...cameras, item]);
    };
    return html`<dialog class="dialog camera-picker studio-picker" aria-label=${title}
      @cancel=${(event: Event) => { event.preventDefault(); this.edit(); }}
      @click=${(event: Event) => { if (event.target === event.currentTarget) this.edit(); }}>
      <form @submit=${submit}>
        <div class="panel-head"><h2>${icon('camera')}${title}</h2>
          <button type="button" class="icon-button" aria-label=${t('close')} ?disabled=${this.saving} @click=${() => this.edit()}>${icon('close')}</button>
        </div>
        <div class="dialog-body">
          ${draft.editing ? html`<div class="dialog-target"><div><span>${draft.removing ? t('studioRemove') : t('cameraSource')}</span>
            <b>${source?.name}</b><small>${draft.entityId}</small></div></div>`
            : options.length ? html`<label class="field"><span>${t('cameraSource')}</span>
              <select data-value=${draft.entityId} ?disabled=${this.saving} @change=${(event: Event) => this.edit({ ...draft, entityId: (event.target as HTMLSelectElement).value, name: '' })}>
                <option value="" disabled>—</option>
                ${source && !selectable ? html`<option disabled value=${draft.entityId}>${draft.entityId}</option>` : nothing}
                ${options.map((option) => html`<option value=${option.entityId!}>${option.name} · ${option.entityId}${option.status === 'ready' ? '' : ' · ' + cameraStatus(language, option)}</option>`)}
              </select></label>` : cameraSetup(language, external.length > 0)}
          ${!draft.editing && source ? html`<div class="camera-large studio-preview" inert>
            ${selectable ? cameraPicture(hass, source, language) : html`<p role="alert">${t('cameraMissing')}</p>`}
          </div>` : nothing}
          ${!draft.removing && (draft.editing || selectable) ? html`<label class="field"><span>${t('title')}</span>
            <input type="text" placeholder=${source?.name || ''} .value=${draft.name} ?disabled=${this.saving}
              @input=${(event: Event) => { draft.name = (event.target as HTMLInputElement).value; }}>
          </label>` : nothing}
          <p class="helper">${t('studioAccount')}</p>
          ${draft.editing && !draft.removing && source?.streaming && hass.user?.is_admin
            ? html`<bambu-camera-preload .hass=${hass} .entity=${draft.entityId} .language=${language}></bambu-camera-preload>`
            : nothing}
          ${this.error ? html`<div role="alert" class="banner error"><span class="copy">${this.error}</span></div>` : nothing}
        </div>
        <div class="dialog-footer">
          ${draft.editing && !draft.removing ? html`<button type="button" class="button danger studio-remove" ?disabled=${this.saving}
            @click=${() => this.edit({ ...draft, removing: true })}>${t('studioRemove')}</button>` : nothing}
          <button type="button" class="button" ?disabled=${this.saving} @click=${() => this.edit()}>${t('cancel')}</button>
          ${draft.editing || options.length ? html`<button type="submit" class="button ${draft.removing ? 'danger' : 'primary'}"
            ?disabled=${this.saving || (!draft.editing && !selectable)}>${t(this.saving ? 'saving' : draft.removing ? 'studioRemove' : 'cameraSave')}</button>` : nothing}
        </div>
      </form>
    </dialog>`;
  }
}

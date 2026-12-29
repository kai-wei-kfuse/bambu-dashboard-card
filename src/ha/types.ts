import type { Language } from '../ui/i18n';
import type { PanTiltMap } from '../domain/cameras';

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed?: string;
  last_updated?: string;
}

export interface DeviceEntry {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  via_device_id?: string | null;
  identifiers?: [string, string][];
  serial_number?: string | null;
  disabled_by?: string | null;
}

export interface EntityEntry {
  entity_id: string;
  config_entry_id?: string | null;
  device_id?: string | null;
  platform?: string;
  translation_key?: string | null;
  unique_id?: string;
  name?: string | null;
  original_name?: string | null;
  disabled_by?: string | null;
  hidden_by?: string | null;
  entity_category?: string | null;
}

export interface HassEvent {
  event_type: string;
  data: Record<string, unknown>;
}

export type Unsubscribe = () => void;

export interface HassConnection {
  subscribeEvents(callback: (event: HassEvent) => void, eventType: string): Promise<Unsubscribe>;
}

export interface HomeAssistant {
  panelUrl: string;
  states: Record<string, HassEntity>;
  language: string;
  connection: HassConnection;
  config?: { time_zone?: string };
  user?: { is_admin: boolean };
  callWS<T>(message: Record<string, unknown>): Promise<T>;
  callService(domain: string, service: string, data?: Record<string, unknown>): Promise<unknown>;
  callApi<T>(method: string, path: string, parameters?: unknown): Promise<T>;
  fetchWithAuth(path: string, options?: RequestInit): Promise<Response>;
}

export interface CardConfig {
  type: string;
  title?: string;
  discovery?: 'auto' | 'selected';
  devices?: string[];
  default_device?: string;
  studio_camera?: string;
  studio_ptz?: PanTiltMap;
  language?: 'auto' | Language;
}

export interface RegistrySnapshot {
  devices: DeviceEntry[];
  entities: EntityEntry[];
}

export interface NativeCard extends HTMLElement {
  hass?: HomeAssistant;
  setConfig(config: Record<string, unknown>): void;
}

declare global {
  interface Window {
    loadCardHelpers?: () => Promise<{
      createCardElement(config: Record<string, unknown>): NativeCard;
    }>;
    customCards?: Record<string, unknown>[];
  }
}

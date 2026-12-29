import type { HassEntity, RegistrySnapshot } from '../ha/types';
import type { Printer } from './printers';
import { isPrinterPlatform } from './printers';

export interface CameraPreference { version: 1; entityId: string | null; hidden?: true }
export interface StudioCamera { entityId: string; name?: string }
export interface StudioPreference { version: 1; cameras: StudioCamera[] }
export const directions = ['up', 'left', 'right', 'down'] as const;
export type Direction = typeof directions[number];
export type PanTiltButtons = Record<Direction, string>;
export type PanTiltMap = Record<string, PanTiltButtons>;
export type CameraStatus = 'ready' | 'missing' | 'disabled' | 'unavailable' | 'unknown';
export interface CameraSource { entityId?: string; name: string; external: boolean; status: CameraStatus; streaming: boolean }
const CAMERA_ID = /^camera\.[a-z0-9_]+$/;

export function isCameraId(value: unknown): value is string {
  return typeof value === 'string' && CAMERA_ID.test(value);
}

export function validatePanTilt(value: unknown): asserts value is PanTiltMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('studio_ptz must map cameras to direction buttons.');
  const seen = new Set<string>();
  for (const [id, controls] of Object.entries(value)) {
    if (!isCameraId(id) || !controls || typeof controls !== 'object' || Object.keys(controls).length !== directions.length) {
      throw new Error('studio_ptz requires one camera.* and four directions per entry.');
    }
    for (const direction of directions) {
      const button: unknown = controls[direction];
      if (typeof button !== 'string' || !/^button\.[a-z0-9_]+$/.test(button) || seen.has(button)) {
        throw new Error('studio_ptz needs distinct button.* entities for up, down, left and right.');
      }
      seen.add(button);
    }
  }
}

export function panTiltReady(buttons: PanTiltButtons, states: Record<string, HassEntity>, registry: RegistrySnapshot): boolean {
  return directions.every((direction) => {
    const id = buttons[direction];
    const entry = registry.entities.find((item) => item.entity_id === id);
    // A button's value is its last press timestamp, which is unknown before the first press.
    return states[id]?.entity_id === id && states[id].state !== 'unavailable' && !entry?.disabled_by && !isPrinterPlatform(entry?.platform);
  });
}

export function parseStudioPreference(value: unknown): StudioPreference {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1
    || !('cameras' in value) || !Array.isArray(value.cameras)) {
    throw new Error('Invalid studio camera preferences.');
  }
  const seen = new Set<string>();
  const cameras = value.cameras.map((row: unknown): StudioCamera => {
    if (!row || typeof row !== 'object' || !('entityId' in row) || !isCameraId(row.entityId)
      || seen.has(row.entityId) || ('name' in row && typeof row.name !== 'string')) {
      throw new Error('Invalid or duplicate studio camera.');
    }
    seen.add(row.entityId);
    const name = 'name' in row && typeof row.name === 'string' ? row.name.trim() : '';
    return name ? { entityId: row.entityId, name } : { entityId: row.entityId };
  });
  return { version: 1, cameras };
}

export function parseCameraPreference(value: unknown): CameraPreference {
  if (value === null) return { version: 1, entityId: null };
  if (typeof value !== 'object' || value === null || !('version' in value) || value.version !== 1 || !('entityId' in value)
    || !(value.entityId === null || isCameraId(value.entityId))
    || ('hidden' in value && (value.hidden !== true || value.entityId !== null))) {
    throw new Error('HA returned an unsupported camera source preference.');
  }
  return 'hidden' in value ? { version: 1, entityId: null, hidden: true } : { version: 1, entityId: value.entityId };
}

export function supportsStream(state?: HassEntity): boolean {
  return (Number(state?.attributes.supported_features) & 2) !== 0;
}

export function cameraSource(entityId: string | undefined, external: boolean, states: Record<string, HassEntity>, registry: RegistrySnapshot): CameraSource {
  const state = entityId ? states[entityId] : undefined;
  const entry = registry.entities.find((candidate) => candidate.entity_id === entityId);
  const friendly = state?.attributes.friendly_name;
  const name = typeof friendly === 'string' && friendly.trim() ? friendly : entry?.name || entry?.original_name || entityId || '';
  const status: CameraStatus = entry?.disabled_by ? 'disabled' : !state ? 'missing' : state.state === 'unavailable' ? 'unavailable' : state.state === 'unknown' ? 'unknown' : 'ready';
  return { entityId, name, external, status, streaming: supportsStream(state) };
}

export function externalCameras(states: Record<string, HassEntity>, registry: RegistrySnapshot): CameraSource[] {
  const internal = new Set(registry.entities.filter((entry) => isPrinterPlatform(entry.platform)).map((entry) => entry.entity_id));
  return Object.keys(states).filter((id) => isCameraId(id) && !internal.has(id))
    .map((id) => cameraSource(id, true, states, registry)).filter((source) => source.status !== 'disabled')
    .sort((a, b) => a.name.localeCompare(b.name) || a.entityId!.localeCompare(b.entityId!));
}

export function resolveCameraSource(printer: Printer, preference: CameraPreference, states: Record<string, HassEntity>, registry: RegistrySnapshot): CameraSource {
  return cameraSource(preference.entityId ?? printer.camera?.entry.entity_id, preference.entityId !== null, states, registry);
}

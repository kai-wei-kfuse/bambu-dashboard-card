import { isCameraId, parseCameraPreference, parseStudioPreference, supportsStream } from '../domain/cameras';
import type { CameraPreference, StudioCamera, StudioPreference } from '../domain/cameras';
import type { HomeAssistant } from './types';
import { getUserData, setUserData } from './user-data';

// HA returns the complete, shared camera preferences for both operations.
export async function cameraPreload(hass: HomeAssistant, entityId: string, enabled?: boolean): Promise<boolean> {
  if (!hass.user?.is_admin || !isCameraId(entityId) || !supportsStream(hass.states[entityId])) {
    throw new Error('Preloading requires an administrator and a streaming camera.');
  }
  const result = await hass.callWS<{ preload_stream?: unknown }>(enabled === undefined
    ? { type: 'camera/get_prefs', entity_id: entityId }
    : { type: 'camera/update_prefs', entity_id: entityId, preload_stream: enabled });
  if (typeof result?.preload_stream !== 'boolean' || (enabled !== undefined && result.preload_stream !== enabled)) {
    throw new Error('Home Assistant did not confirm the camera preload setting.');
  }
  return result.preload_stream;
}

export class StudioCameraClient {
  constructor(private hass: HomeAssistant, private panel: string) {}

  private get key(): string {
    if (!this.panel) throw new Error('Home Assistant dashboard ID is missing.');
    return `bambu_dashboard.studio_cameras.v1.${this.panel}`;
  }

  async load(): Promise<StudioPreference | null> {
    const value = await getUserData(this.hass, this.key);
    return value === null ? null : parseStudioPreference(value);
  }

  async save(cameras: StudioCamera[]): Promise<StudioPreference> {
    const preference = parseStudioPreference({ version: 1, cameras });
    await setUserData(this.hass, this.key, preference);
    return preference;
  }
}

export class CameraSourceClient {
  constructor(private hass: HomeAssistant) {}
  async load(printerId: string): Promise<CameraPreference> {
    return parseCameraPreference(await getUserData(this.hass, this.key(printerId)));
  }
  async save(printerId: string, preference: CameraPreference): Promise<void> {
    await setUserData(this.hass, this.key(printerId), parseCameraPreference(preference));
  }
  private key(printerId: string): string { return `bambu_dashboard.camera_source.v1.${printerId}`; }
}

// ha_creality_ws 0.9.10 uses translation keys, even for renamed entities.
// The two targets are number entities, not separate temperature sensors.
export const crealityReadings: ReadonlyMap<string, readonly [string, string]> = new Map([
  ['nozzle_temp', ['nozzle_temperature', 'sensor']],
  ['bed_temp', ['bed_temperature', 'sensor']],
  ['target_nozzle_temp', ['nozzle_target', 'number']],
  ['target_bed_temp', ['bed_target', 'number']],
  ['remaining_time', ['print_left_time', 'sensor']],
  ['speed_profile', ['feedrate_pct', 'sensor']],
  ['print_length', ['used_material_length', 'sensor']],
]);

// "processing" includes cancelling, and a device error need not terminate a job.
const statuses = new Map([
  ['printing', 'running'], ['paused', 'pause'], ['completed', 'finish'], ['off', 'offline'],
]);

export function crealityStatus(raw: string): string {
  return statuses.get(raw) ?? raw;
}

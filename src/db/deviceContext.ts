import { ensureDatabaseSeeded } from './seed';

export async function getLocalDeviceId(): Promise<string> {
  const sync = await ensureDatabaseSeeded();
  return sync.deviceId;
}

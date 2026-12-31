const READ_ONLY_KEY = 'mosque_peace_read_only_mode_v1';

export function isReadOnlyMode(): boolean {
  try {
    return window.localStorage.getItem(READ_ONLY_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setReadOnlyMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(READ_ONLY_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('mp-readonly-changed', { detail: enabled }));
  } catch {
    // ignore
  }
}

const UI_PREF_KEY = 'mosque_peace_ui_prefs_v1';

export interface UiPreferences {
  language: 'id' | 'en';
  lastSelectedFundFilter: string;
}

const DEFAULT_PREFS: UiPreferences = {
  language: 'id',
  lastSelectedFundFilter: 'all',
};

export function loadUiPreferences(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(UI_PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      language: parsed.language === 'en' ? 'en' : 'id',
      lastSelectedFundFilter:
        typeof parsed.lastSelectedFundFilter === 'string' ? parsed.lastSelectedFundFilter : 'all',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveUiPreferences(patch: Partial<UiPreferences>): UiPreferences {
  const next = { ...loadUiPreferences(), ...patch };
  try {
    window.localStorage.setItem(UI_PREF_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors for lightweight UI preferences
  }
  return next;
}

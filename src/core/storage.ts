import type { PlayerProfile } from './types';

const STORAGE_KEY = 'dino_discovery_island_profile_v1';
const memoryFallback = new Map<string, string>();

export function createDefaultProfile(): PlayerProfile {
  return {
    trophies: ['🥚'],
    stars: 0,
    skills: {},
    settings: {
      voiceEnabled: true,
      sfxEnabled: true,
      muted: false,
      alwaysScaffold: false,
      activeMonth: 1,
    },
  };
}

function getStore(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadProfile(): PlayerProfile {
  const store = getStore();
  const raw = store ? store.getItem(STORAGE_KEY) : (memoryFallback.get(STORAGE_KEY) ?? null);
  if (!raw) return createDefaultProfile();
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const defaults = createDefaultProfile();
    return {
      trophies: Array.isArray(parsed.trophies) ? parsed.trophies : defaults.trophies,
      stars: typeof parsed.stars === 'number' ? parsed.stars : defaults.stars,
      skills: parsed.skills && typeof parsed.skills === 'object' ? parsed.skills : {},
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  const serialized = JSON.stringify(profile);
  const store = getStore();
  if (store) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      return;
    } catch {
      // Fall back to memory
    }
  }
  memoryFallback.set(STORAGE_KEY, serialized);
}

export function clearProfile(): PlayerProfile {
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}

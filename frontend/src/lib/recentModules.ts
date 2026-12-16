import {
  UTILITY_MODULES,
  type UtilityModuleDefinition,
  type UtilityModuleId,
} from './navigation';

const STORAGE_KEY = 'mann.recentModules.v1';
const MAX_RECENT = 4;

const VALID_IDS = new Set<string>(UTILITY_MODULES.map((m) => m.id));

export function getRecentModuleIds(): UtilityModuleId[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is UtilityModuleId => typeof id === 'string' && VALID_IDS.has(id),
    );
  } catch {
    return [];
  }
}

export function recordRecentModule(id: UtilityModuleId): void {
  if (typeof window === 'undefined') return;

  try {
    const current = getRecentModuleIds().filter((item) => item !== id);
    const updated = [id, ...current].slice(0, MAX_RECENT);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function getRecentModules(): UtilityModuleDefinition[] {
  const ids = getRecentModuleIds();
  return ids
    .map((id) => UTILITY_MODULES.find((mod) => mod.id === id))
    .filter((mod): mod is UtilityModuleDefinition => mod !== undefined);
}

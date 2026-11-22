import { inputInfoSettings } from '../core/input-information.js';
/** Optional preference I/O. Field values and captures are never saved here. */
export function inputPreferences({ key = 'base-input-information-v1', storage = () => localStorage } = {}) {
  return {
    load() { try { const text = storage().getItem(key); return { value: inputInfoSettings(text ? JSON.parse(text) : {}), error: null }; } catch (error) { return { value: inputInfoSettings(), error }; } },
    save(value) { try { storage().setItem(key, JSON.stringify(inputInfoSettings(value))); return { error: null }; } catch (error) { return { error }; } },
  };
}

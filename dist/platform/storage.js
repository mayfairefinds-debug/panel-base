/** Inject storage for testing or replacement; acquisition failures remain visible. */
export function createLocalRepository(getStorage = () => window.localStorage) {
  const key = 'base-workspace-v1'; // Retain key to migrate the initial release.
  return {
    read() {
      try { return { value: JSON.parse(getStorage().getItem(key) || 'null'), error: null }; }
      catch (error) { return { value: null, error }; }
    },
    write(snapshot) {
      try { getStorage().setItem(key, JSON.stringify(snapshot)); return { error: null }; }
      catch (error) { return { error }; }
    },
  };
}

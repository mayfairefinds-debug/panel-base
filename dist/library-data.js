export const SAMPLE = Object.freeze({ id: 'sample', title: 'Weekly output · sample', x: 'day', y: ['completed', 'planned'], fields: [{ key: 'day', label: 'Day', type: 'category' }, { key: 'completed', label: 'Completed', type: 'number' }, { key: 'planned', label: 'Planned', type: 'number' }], rows: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, i) => ({ day, completed: [28, 36, 31, 46, 52][i], planned: [35, 38, 42, 48, 55][i] })) });
export const SAMPLES = [12, 20, 18, 28, 23, 35, 30, 43, 39, 51, 46, 58];
export const ITEMS = [{ label: 'North', value: 82, change: 2 }, { label: 'West', value: 64, change: -1 }, { label: 'East', value: 48, change: 0 }];
export const EVENTS = [{ label: 'Idea captured', date: '2026-11-01', detail: 'A reusable source' }, { label: 'Prototype ready', date: '2026-11-05', detail: 'Same atoms, new view' }];
export const FLIGHTS = [{ label: 'Explore', start: '2026-11-01', end: '2026-11-12' }, { label: 'Build', start: '2026-11-08', end: '2026-11-24' }];

export const RULE_VERSION = 1;
export const SKILLS = Object.freeze([
  { id: 'photography', name: 'Photography', mark: '◈', xp: 10, description: 'Send a photographed product for research.' },
  { id: 'curation', name: 'Curation', mark: '✦', xp: 20, description: 'Approve and publish a distinct product.' },
  { id: 'stockkeeping', name: 'Stockkeeping', mark: '▦', xp: 5, description: 'Assign a product a storage location.' },
  { id: 'showmanship', name: 'Showmanship', mark: '◇', xp: 20, description: 'Prepare a saved show that passes its checks.' },
  { id: 'broadcasting', name: 'Broadcasting', mark: '◎', xp: 10, description: 'Finish a practice recording of at least 30 seconds.' },
]);
export const MILESTONES = Object.freeze([
  { id: 'first-find', name: 'First Find', count: 1, style: 'Ember', color: '#d99b62' },
  { id: 'tray-builder', name: 'Tray Builder', count: 10, style: 'Meadow', color: '#72ad91' },
  { id: 'curator', name: 'Curator', count: 25, style: 'Twilight', color: '#a8a0dd' },
  { id: 'growing-shop', name: 'Growing Shop', count: 50, style: 'Harbor', color: '#7cbbd0' },
  { id: 'treasure-keeper', name: 'Treasure Keeper', count: 100, style: 'Gilded', color: '#d8bd6f' },
]);
export function skillProgress(xp = 0) {
  xp = Number.isSafeInteger(xp) && xp > 0 ? xp : 0;
  const level = Math.min(99, Math.floor(Math.sqrt(xp / 12)) + 1);
  const floor = 12 * (level - 1) ** 2, next = level === 99 ? null : 12 * level ** 2;
  return { xp, level, floor, next, remaining: next === null ? 0 : next - xp, fraction: next === null ? 1 : (xp - floor) / (next - floor) };
}
export function progressSummary(rows = [], insight = null) {
  const skills = SKILLS.map(skill => {
    const count = key => rows.filter(r => r.skill === skill.id && (!key || r.evidence === key)).reduce((n, r) => n + (Number.isSafeInteger(Number(r.count)) && Number(r.count) > 0 ? Number(r.count) : 0), 0);
    const total = count();
    return { ...skill, count: total, verified: count('server_verified'), reported: count('local_reported'), ...skillProgress(Math.min(Number.MAX_SAFE_INTEGER, total * skill.xp)) };
  });
  const counts = Object.fromEntries(skills.map(s => [s.id, s.count]));
  if (insight?.discovered && insight?.visible === true) skills.push({id:'insight',name:'Insight',mark:'?',description:'Help improve Right2Inv with useful feedback.',count:insight.reports?.length||0,verified:0,reported:0,...skillProgress(Number(insight.xp))});
  const milestones = MILESTONES.map(m => ({ ...m, unlocked: counts.curation >= m.count }));
  const quests = [
    { id: 'first-find', name: 'Your first find', description: 'Photograph a product and finalize a listing.', done: Number(counts.photography > 0) + Number(counts.curation > 0), goal: 2, page: counts.photography ? 'queue' : 'intake' },
    { id: 'organized-tray', name: 'An organized tray', description: 'Assign storage to five different products.', done: Math.min(5, counts.stockkeeping), goal: 5, page: 'inventory' },
    { id: 'first-show', name: 'First show prep', description: 'Finalize a product, prepare a show, and record a 30-second practice.', done: Number(counts.curation > 0) + Number(counts.showmanship > 0) + Number(counts.broadcasting > 0), goal: 3, page: counts.showmanship ? 'studio' : 'shows' },
  ].map(q => ({ ...q, complete: q.done === q.goal }));
  return { skills, totalLevel: skills.reduce((n, s) => n + s.level, 0), milestones, quests, finalized: counts.curation };
}
export function adventureSettings(raw = {}) {
  return { enabled: raw?.enabled === true, celebrate: raw?.celebrate !== false, title: MILESTONES.some(m => m.id === raw?.title) ? raw.title : '', style: MILESTONES.some(m => m.id === raw?.style) ? raw.style : '' };
}

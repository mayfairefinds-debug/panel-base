import { entryText } from './notes.js';

export function notebookStats(books) {
  const all = Array.isArray(books) ? books : [books];
  const entries = all.flatMap(book => book.entries.map(entry => ({ ...entry, notebookId: book.id, notebookTitle: book.title, tags: book.tags || [] })));
  const now = new Date();
  return Object.freeze({
    overview: overview(all, entries),
    activity: activity(entries, now),
    capture: captureBreakdown(entries),
    tags: tagBreakdown(all),
    streaks: streaks(entries, now),
    hourly: hourlyPattern(entries),
    notebooks: notebookSummaries(all),
  });
}

function overview(books, entries) {
  let totalWords = 0, totalDuration = 0, totalRevisions = 0;
  for (const entry of entries) {
    const text = entryText(entry);
    if (text) totalWords += text.split(/\s+/).filter(Boolean).length;
    if (entry.kind === 'audio' && entry.source.duration) totalDuration += entry.source.duration;
    totalRevisions += entry.revisions.length;
  }
  return Object.freeze({
    notebooks: books.length,
    entries: entries.length,
    words: totalWords,
    recordingSeconds: totalDuration,
    revisions: totalRevisions,
    kinds: Object.freeze(entries.reduce((counts, entry) => { counts[entry.kind] = (counts[entry.kind] || 0) + 1; return counts; }, {})),
  });
}

function activity(entries, now) {
  const days = new Map();
  for (const entry of entries) {
    const day = entry.createdAt.slice(0, 10);
    const record = days.get(day) || { date: day, count: 0, words: 0, kinds: {} };
    record.count++;
    const text = entryText(entry);
    if (text) record.words += text.split(/\s+/).filter(Boolean).length;
    record.kinds[entry.kind] = (record.kinds[entry.kind] || 0) + 1;
    days.set(day, record);
  }
  const sorted = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const recent = recentDays(sorted, now, 90);
  return Object.freeze({ byDay: Object.freeze(sorted.map(Object.freeze)), recent: Object.freeze(recent.map(Object.freeze)) });
}

function recentDays(sorted, now, count) {
  const result = [];
  const start = new Date(now);
  start.setDate(start.getDate() - count + 1);
  const lookup = new Map(sorted.map(day => [day.date, day]));
  for (let i = 0; i < count; i++) {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    const key = date.toISOString().slice(0, 10);
    result.push(lookup.get(key) || { date: key, count: 0, words: 0, kinds: {} });
  }
  return result;
}

function captureBreakdown(entries) {
  const kinds = { text: 0, audio: 0, ink: 0, image: 0, file: 0 };
  for (const entry of entries) kinds[entry.kind] = (kinds[entry.kind] || 0) + 1;
  const total = entries.length || 1;
  return Object.freeze({
    counts: Object.freeze({ ...kinds }),
    ratios: Object.freeze(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, Math.round(v / total * 100)]))),
    total: entries.length,
  });
}

function tagBreakdown(books) {
  const tags = new Map();
  for (const book of books) {
    for (const tag of (book.tags || [])) {
      const record = tags.get(tag) || { tag, notebooks: 0, entries: 0, words: 0 };
      record.notebooks++;
      for (const entry of book.entries) {
        record.entries++;
        const text = entryText(entry);
        if (text) record.words += text.split(/\s+/).filter(Boolean).length;
      }
      tags.set(tag, record);
    }
  }
  const untagged = books.filter(book => !(book.tags || []).length);
  if (untagged.length) {
    const record = { tag: '(untagged)', notebooks: untagged.length, entries: 0, words: 0 };
    for (const book of untagged) {
      for (const entry of book.entries) {
        record.entries++;
        const text = entryText(entry);
        if (text) record.words += text.split(/\s+/).filter(Boolean).length;
      }
    }
    tags.set('(untagged)', record);
  }
  return Object.freeze([...tags.values()].sort((a, b) => b.entries - a.entries).map(Object.freeze));
}

function streaks(entries, now) {
  const days = new Set(entries.map(entry => entry.createdAt.slice(0, 10)));
  if (!days.size) return Object.freeze({ current: 0, longest: 0, totalActiveDays: 0 });
  const sorted = [...days].sort();
  let longest = 1, run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]), curr = new Date(sorted[i]);
    const diff = (curr - prev) / 86400000;
    if (diff === 1) { run++; if (run > longest) longest = run; }
    else run = 1;
  }
  const today = now.toISOString().slice(0, 10);
  let current = 0;
  for (let d = new Date(now); ; d.setDate(d.getDate() - 1)) {
    const key = d.toISOString().slice(0, 10);
    if (days.has(key)) current++;
    else if (key < today) break;
    else continue;
  }
  return Object.freeze({ current, longest, totalActiveDays: days.size });
}

function hourlyPattern(entries) {
  const hours = new Array(24).fill(0);
  for (const entry of entries) {
    const hour = new Date(entry.createdAt).getHours();
    if (hour >= 0 && hour < 24) hours[hour]++;
  }
  const peak = hours.indexOf(Math.max(...hours));
  return Object.freeze({ counts: Object.freeze([...hours]), peak });
}

function notebookSummaries(books) {
  return Object.freeze(books.map(book => {
    let words = 0;
    for (const entry of book.entries) {
      const text = entryText(entry);
      if (text) words += text.split(/\s+/).filter(Boolean).length;
    }
    return Object.freeze({
      id: book.id, title: book.title, tags: Object.freeze([...(book.tags || [])]),
      entries: book.entries.length, words,
      kinds: Object.freeze(book.entries.reduce((counts, entry) => { counts[entry.kind] = (counts[entry.kind] || 0) + 1; return counts; }, {})),
      created: book.createdAt, updated: book.updatedAt,
    });
  }).sort((a, b) => b.updated.localeCompare(a.updated)));
}

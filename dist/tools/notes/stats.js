import { element } from '../../atoms/ui.js';
import { stack, divider, scrollArea } from '../../atoms/layout.js';
import { stat, keyValue, chip } from '../../display/values.js';
import { sparkline, heatStrip, shareBar, miniBars } from '../../display/series.js';
import { notebookStats } from '../../core/note-stats.js';

export function createNotesStats() {
  const container = element('div', { style: { padding: '10px', display: 'flex', flexDirection: 'column', gap: '16px' } });
  const emptyState = element('p', { style: { opacity: '0.5', textAlign: 'center', padding: '32px 16px' } }, 'No notes yet. Start capturing to see your stats.');

  function render(books) {
    if (!books.length) { container.replaceChildren(emptyState); return; }
    const stats = notebookStats(books);

    const overviewSection = stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'Overview'),
      stack([
        stat(stats.overview.notebooks, { label: 'Notebooks' }),
        stat(stats.overview.entries, { label: 'Total captures' }),
        stat(stats.overview.words, { label: 'Words', animate: true }),
        stat(formatDuration(stats.overview.recordingSeconds), { label: 'Recorded' }),
      ], { direction: 'row', gap: '12px', style: { flexWrap: 'wrap' } }),
    ], { gap: '8px' });

    const captureSection = stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'Capture breakdown'),
      shareBar([
        { label: 'Voice', value: stats.capture.counts.audio },
        { label: 'Typed', value: stats.capture.counts.text },
        { label: 'Ink', value: stats.capture.counts.ink },
        { label: 'Photo', value: stats.capture.counts.image },
        { label: 'File', value: stats.capture.counts.file },
      ], { label: 'How you capture' }),
      stack(Object.entries(stats.capture.ratios).filter(([, v]) => v > 0).map(([kind, pct]) =>
        keyValue(kind, `${pct}%`)
      ), { gap: '2px' }),
    ], { gap: '8px' });

    const activitySection = stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'Activity — last 90 days'),
      heatStrip(stats.activity.recent.map(day => day.count), {
        calendar: true,
        start: stats.activity.recent[0]?.date || new Date().toISOString().slice(0, 10),
        label: 'Note activity',
      }),
      stack([
        keyValue('Current streak', `${stats.streaks.current} day${stats.streaks.current !== 1 ? 's' : ''}`),
        keyValue('Longest streak', `${stats.streaks.longest} day${stats.streaks.longest !== 1 ? 's' : ''}`),
        keyValue('Active days', `${stats.streaks.totalActiveDays}`),
      ], { gap: '2px' }),
    ], { gap: '8px' });

    const wordsSection = stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'Words per day'),
      sparkline(stats.activity.recent.map(day => day.words), { width: 280, height: 48, label: 'Daily words', fill: true }),
    ], { gap: '8px' });

    const hourlySection = stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'When you capture'),
      miniBars(stats.hourly.counts, { width: 280, height: 48, label: 'Hourly pattern' }),
      keyValue('Peak hour', `${stats.hourly.peak}:00`),
    ], { gap: '8px' });

    const tagSection = stats.tags.length ? stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'Your interests'),
      ...stats.tags.map(tag => stack([
        stack([
          chip(tag.tag, { kind: 'pill', tone: tag.tag === '(untagged)' ? 'neutral' : 'info' }),
          element('span', { style: { fontSize: '12px', opacity: '0.6' } }, `${tag.notebooks} notebook${tag.notebooks !== 1 ? 's' : ''} · ${tag.entries} captures · ${tag.words} words`),
        ], { direction: 'row', gap: '8px', style: { alignItems: 'center', flexWrap: 'wrap' } }),
      ], { gap: '4px' })),
    ], { gap: '8px' }) : null;

    const topNotebooks = stats.notebooks.slice(0, 5);
    const topSection = topNotebooks.length ? stack([
      element('h3', { style: { margin: '0', fontSize: '13px', textTransform: 'uppercase', opacity: '0.5', letterSpacing: '0.5px' } }, 'Top notebooks'),
      ...topNotebooks.map((book, i) => stack([
        element('span', { style: { fontWeight: '600', fontSize: '13px' } }, `${i + 1}. ${book.title}`),
        element('span', { style: { fontSize: '12px', opacity: '0.6' } }, `${book.entries} captures · ${book.words} words`),
        book.tags.length ? stack(book.tags.map(tag => chip(tag, { kind: 'pill' })), { direction: 'row', gap: '4px' }) : null,
      ].filter(Boolean), { gap: '2px' })),
    ], { gap: '8px' }) : null;

    container.replaceChildren(...[
      overviewSection, divider(),
      captureSection, divider(),
      activitySection, divider(),
      wordsSection, divider(),
      hourlySection, divider(),
      tagSection, tagSection ? divider() : null,
      topSection,
    ].filter(Boolean));
  }

  const section = scrollArea(container, { style: { height: '100%' } });
  function dispose() { container.replaceChildren(); }
  return { section, render, dispose };
}

function formatDuration(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '0s';
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = Math.floor(seconds % 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

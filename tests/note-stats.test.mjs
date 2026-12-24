import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Notebook, createNotebook } from '../dist/core/notes.js';
import { notebookStats } from '../dist/core/note-stats.js';

function makeBook(options = {}) {
  const id = options.id || crypto.randomUUID();
  const book = createNotebook({ id, title: options.title || 'Test' });
  const nowOpts = options.now ? { now: () => options.now } : {};
  const notebook = new Notebook(book, nowOpts);
  if (options.tags) notebook.tag(options.tags);
  if (options.entries) {
    for (const entry of options.entries) {
      notebook.capture(entry.kind || 'text', entry.source || { text: entry.text || 'hello world' });
    }
  }
  return notebook.snapshot;
}

describe('Notebook tags', () => {
  it('creates notebook with empty tags', () => {
    const book = createNotebook({ id: 'test-1' });
    assert.deepStrictEqual(book.tags, []);
  });

  it('sets and normalizes tags', () => {
    const notebook = new Notebook(createNotebook({ id: 'test-2' }));
    notebook.tag(['Game', ' Music ', 'game', '']);
    assert.deepStrictEqual(notebook.snapshot.tags, ['game', 'music']);
  });

  it('validates tags as array', () => {
    const notebook = new Notebook(createNotebook({ id: 'test-3' }));
    assert.throws(() => notebook.tag('not-array'), TypeError);
  });

  it('limits tags to 100', () => {
    const notebook = new Notebook(createNotebook({ id: 'test-4' }));
    notebook.tag(Array.from({ length: 150 }, (_, i) => `tag-${i}`));
    assert.equal(notebook.snapshot.tags.length, 100);
  });

  it('validates existing notebooks without tags', () => {
    const raw = createNotebook({ id: 'test-5' });
    const withoutTags = { ...raw };
    delete withoutTags.tags;
    const notebook = new Notebook(withoutTags);
    assert.deepStrictEqual(notebook.snapshot.tags, []);
  });
});

describe('notebookStats', () => {
  it('handles empty books', () => {
    const stats = notebookStats([]);
    assert.equal(stats.overview.notebooks, 0);
    assert.equal(stats.overview.entries, 0);
    assert.equal(stats.overview.words, 0);
  });

  it('computes overview from single book', () => {
    const book = makeBook({ entries: [{ text: 'one two three' }, { text: 'four five' }] });
    const stats = notebookStats([book]);
    assert.equal(stats.overview.notebooks, 1);
    assert.equal(stats.overview.entries, 2);
    assert.equal(stats.overview.words, 5);
    assert.equal(stats.overview.kinds.text, 2);
  });

  it('computes capture breakdown ratios', () => {
    const book = makeBook({ entries: [{ text: 'a' }, { text: 'b' }, { text: 'c' }, { text: 'd' }] });
    const stats = notebookStats([book]);
    assert.equal(stats.capture.counts.text, 4);
    assert.equal(stats.capture.ratios.text, 100);
    assert.equal(stats.capture.total, 4);
  });

  it('computes tag breakdown', () => {
    const book1 = makeBook({ tags: ['game'], entries: [{ text: 'a b c' }] });
    const book2 = makeBook({ tags: ['music'], entries: [{ text: 'd e' }] });
    const book3 = makeBook({ entries: [{ text: 'f' }] });
    const stats = notebookStats([book1, book2, book3]);
    assert.equal(stats.tags.length, 3);
    const game = stats.tags.find(t => t.tag === 'game');
    assert.equal(game.notebooks, 1);
    assert.equal(game.entries, 1);
    assert.equal(game.words, 3);
    const untagged = stats.tags.find(t => t.tag === '(untagged)');
    assert.equal(untagged.notebooks, 1);
  });

  it('computes hourly pattern', () => {
    const book = makeBook({ entries: [{ text: 'a' }] });
    const stats = notebookStats([book]);
    assert.equal(stats.hourly.counts.length, 24);
    const total = stats.hourly.counts.reduce((a, b) => a + b, 0);
    assert.equal(total, 1);
  });

  it('computes streaks', () => {
    const stats = notebookStats([]);
    assert.equal(stats.streaks.current, 0);
    assert.equal(stats.streaks.longest, 0);
    assert.equal(stats.streaks.totalActiveDays, 0);
  });

  it('computes notebook summaries sorted by updated', () => {
    const book1 = makeBook({ title: 'Old', entries: [{ text: 'x' }], now: '2024-01-01T00:00:00.000Z' });
    const book2 = makeBook({ title: 'New', entries: [{ text: 'y z' }], now: '2024-01-02T00:00:00.000Z' });
    const stats = notebookStats([book1, book2]);
    assert.equal(stats.notebooks.length, 2);
    assert.equal(stats.notebooks[0].title, 'New');
  });

  it('provides 90-day activity grid', () => {
    const book = makeBook({ entries: [{ text: 'a' }] });
    const stats = notebookStats([book]);
    assert.equal(stats.activity.recent.length, 90);
  });

  it('aggregates across multiple books', () => {
    const books = [
      makeBook({ tags: ['game'], entries: [{ text: 'one' }, { text: 'two three' }] }),
      makeBook({ tags: ['game', 'music'], entries: [{ text: 'four' }] }),
    ];
    const stats = notebookStats(books);
    assert.equal(stats.overview.notebooks, 2);
    assert.equal(stats.overview.entries, 3);
    assert.equal(stats.overview.words, 4);
    const game = stats.tags.find(t => t.tag === 'game');
    assert.equal(game.notebooks, 2);
    assert.equal(game.entries, 3);
  });
});

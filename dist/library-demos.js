import { element, text, keycap, truncate, link, icon, image, avatar, avatarStack, emoji } from './atoms/ui.js';
import { box, stack, grid, spacer, divider, panelShell, scrollArea, splitPane, tabs, accordion, portal } from './atoms/layout.js';
import { button, input, select, toggle, slider, range, stepper, colorPicker, datePicker, dateRange, fileDropZone, field, combobox } from './atoms/inputs.js';
import { tooltip, popover, dropdown, contextMenu, modal, drawer, toast, banner, spinner, skeleton, confirm, emptyState } from './atoms/overlays.js';
import { breadcrumb, pagination, sidebarItem, commandPalette, workspaceSwitcher } from './atoms/navigation.js';
import { svg, svgElement } from './atoms/svg.js';
import { ThemeProvider, LocaleProvider, useTheme, useDrag, useResizeObserver, useInView, useAnimatedNumber, useContextMenu, useHotkey, useDataDescriptor } from './platform/foundation.js';
import { DataChannel } from './core/data.js';
import { formatValue, relativeTime, EventBus } from './core/format.js';
import { linearScale, timeScale, bandScale, logScale } from './core/scales.js';
import { dataDescriptor, inferType } from './core/descriptor.js';
import { value, stat, delta, status, chip, counter, rating, keyValue } from './display/values.js';
import { measure } from './display/measures.js';
import { sparkline, miniBars, heatStrip, shareBar, rankList, timelineBar } from './display/series.js';
import { table, list, tree, cardGrid, kanban, timeline, gallery, richCell } from './display/collections.js';
import { autoValue, dataView, dataState } from './display/renderer.js';
import { axis, tick, gridline, axisLabel, dataLabel, threshold, annotation, crosshair } from './charts/parts.js';
import * as marks from './charts/marks.js';
import { renderChart } from './charts/render.js';
import { chartShell } from './charts/shell.js';
import { compose } from './components/composition.js';
import { numberTicker, barGrow, lineDraw, stagger, hoverLift, springOnDrag } from './effects/motion.js';
import { ambient } from './effects/ambient.js';
import { confetti, badgePop, clickRipple, streakFlame, medal, emojiReaction } from './effects/rewards.js';
import { emptyArt, mascotSlot, themeSwatches, accentPicker, SoundCues } from './effects/personality.js';
import { BUSINESS_PRESETS } from './presets/business.js';
import { SAMPLE, SAMPLES, ITEMS, EVENTS, FLIGHTS } from './library-data.js';
const row = children => stack(children, { direction: 'row', gap: '6px', style: { alignItems: 'center', flexWrap: 'wrap' } });
const result = (node, dispose = () => {}, note = '') => ({ node, dispose, note });
/** Each entry exercises an exported implementation; disposers belong to the gallery. */
export function demoFor(entry) {
  const i = entry.variant; let node, cleanup = [], note = '';
  const own = resource => { cleanup.push(() => resource.dispose()); return resource; };
  const output = element('output', { 'aria-live': 'polite' }, 'Ready');
  switch (entry.demo) {
    case 'tokens': {
      const groups = [['--accent', '--surface', '--text', '--line'], ['--space-1', '--space-2', '--space-3', '--space-4'], ['--radius-sm', '--radius', '--radius-lg'], ['--shadow'], ['--font-xs', '--font-sm', '--font-md', '--font-lg', '--font-xl'], ['--motion-fast', '--motion-normal', '--motion-slow'], ['--ease-standard', '--ease-spring'], ['--z-canvas', '--z-panel', '--z-flyout', '--z-popover', '--z-modal', '--z-toast']];
      node = stack(groups[i].map(token => element('div', { 'data-ui': 'key-value' }, [text(token, { kind: 'mono' }), element('code', { 'data-token': token }, 'inherited')]))); break;
    }
    case 'providers': {
      node = panelShell({ title: 'Scoped provider', body: [output] });
      const provider = own(new ThemeProvider(node, { theme: 'graphite' })); cleanup.push(useTheme(provider, state => output.value = `${state.theme} · ${state.locale} · motion ${state.reducedMotion ? 'reduced' : 'full'}`));
      if (i === 0) node.append(themeSwatches(provider));
      if (i === 1) node.append(accentPicker(node));
      if (i === 2) node.append(toggle('Reduce motion', { onChange: event => provider.update({ reducedMotion: event.target.checked }) }));
      if (i === 3) { const locale = new LocaleProvider(); cleanup.push(locale.subscribe(state => output.value = formatValue(12345.67, { locale: state.locale, type: 'currency' }))); node.append(select(['en-US', 'de-DE', 'ja-JP'], { label: 'Locale', onChange: event => locale.set(event.target.value) })); } break;
    }
    case 'hooks': {
      const target = button(i === 0 ? 'Drag me' : i === 5 ? 'Focus here, press Alt+K' : 'Run hook'); node = stack([target, output]);
      if (i === 0) { target.style.touchAction = 'none'; cleanup.push(useDrag(target, { move: ({ dx, dy }) => { target.style.translate = `${dx}px ${dy}px`; output.value = `${Math.round(dx)}, ${Math.round(dy)}`; }, end: () => target.style.translate = '' })); }
      if (i === 1) { target.style.resize = 'horizontal'; target.style.overflow = 'auto'; cleanup.push(useResizeObserver(target, rect => output.value = `Observed width: ${Math.round(rect.width)}px`)); note = 'Resize the button with its lower corner.'; }
      if (i === 2) cleanup.push(useInView(target, visible => output.value = visible ? 'In view' : 'Outside view'));
      if (i === 3) { let stop = () => {}; target.onclick = () => { stop(); stop = useAnimatedNumber(0, 1234, n => output.value = Math.round(n)); }; cleanup.push(() => stop()); }
      if (i === 4) cleanup.push(useContextMenu(target, ({ x, y }) => output.value = `Context request at ${Math.round(x)}, ${Math.round(y)}`));
      if (i === 5) cleanup.push(useHotkey(target, 'alt+k', () => output.value = 'Scoped hotkey received'));
      if (i === 6) { const source = new DataChannel(SAMPLE); cleanup.push(useDataDescriptor(source, descriptor => output.value = `${descriptor.rows.length} records; ${descriptor.fields.length} fields`)); target.onclick = () => source.update({ rows: [...source.snapshot.rows, { day: 'Sat', completed: 61, planned: 60 }] }); } break;
    }
    case 'utilities': {
      if (i === 0) node = stack([keyValue('Linear 50 →', linearScale([0, 100], [0, 1])(50)), keyValue('Log 10 →', logScale([1, 100], [0, 1])(10)), keyValue('Time midpoint →', timeScale(['2026-01-01', '2026-01-03'], [0, 1])('2026-01-02')), keyValue('Band B →', bandScale(['A', 'B', 'C'], [0, 300])('B'))]);
      if (i === 1) node = stack(['number', 'currency', 'percent', 'compact'].map(type => keyValue(type, type === 'percent' ? .1234 : 12345.67, { type })));
      if (i === 2) node = stack([value(new Date()), text(relativeTime(Date.now() - 3600000))]);
      if (i === 3) { const bus = new EventBus(); let count = 0; cleanup.push(bus.on('sample', n => output.value = `Event ${n}`)); node = row([button('Emit event', { onClick: () => bus.emit('sample', ++count) }), output]); }
      if (i === 4) node = stack([[1, 2], [true, false], ['2026-01-01', '2026-01-02'], [[1, 2], [3, 4]]].map(values => keyValue(JSON.stringify(values), inferType(values)))); break;
    }
    case 'structure': {
      const tiles = ['One', 'Two', 'Three'].map(label => box(label, { style: { border: '1px solid var(--line)', padding: '5px' } }));
      node = [() => box(tiles), () => stack(tiles,{direction:'row'}), () => grid(tiles, { min: '120px' }), () => row([text('Left'), spacer(), text('Right')]), () => stack([text('Above'), divider(), text('Below')]), () => panelShell({ title: 'Integrated title', body: 'Application content', footer: 'Footer slot', actions: [button('×', { 'aria-label': 'Example close' })] }), () => scrollArea(Array.from({ length: 12 }, (_, n) => element('div', {}, `Record ${n + 1}`)), { height: '90px' }), () => splitPane(tiles[0], tiles[1]), () => tabs([{ id: 'a', label: 'Values', content: 'First view stays mounted' }, { id: 'b', label: 'Notes', content: input({ placeholder: 'Retained input' }) }]), () => accordion([{ label: 'First section', content: 'Native disclosure', open: true }, { label: 'Second section', content: 'One open at a time' }]), () => { const content = input({ value: 'Same node' }), origin = box([text('Original owner'), content]), target = box(text('Portal target')), trigger = button('Move to target'); let restore; trigger.onclick = () => { if (restore) { restore(); restore = undefined; trigger.textContent = 'Move to target'; } else { restore = portal(content, target); trigger.textContent = 'Restore to owner'; } }; cleanup.push(() => restore?.()); return stack([origin, target, trigger]); }][i]();
      if(i===1||i===2)note='Container-responsive layout: resize the example or place it in any panel; controls wrap without replacing their state.';
      if (i === 10) note = 'portal(node, target) returns a restore disposer. Popover examples exercise the native top layer.'; break;
    }
    case 'text': node = [() => text('Clear hierarchy', { kind: 'heading', level: 3 }), () => text('Body text uses the shared type scale.'), () => text('Caption / supporting information', { kind: 'caption' }), () => text('const source = data;', { kind: 'mono' }), () => truncate('A longer piece of information that keeps a native title tooltip when truncated.'), () => link('Open the layered workbench', 'system.html'), () => row([keycap('Ctrl'), '+', keycap('K')]), () => row(['chart', 'check', 'plus', 'arrow', 'info'].map(name => icon(name, name))), () => image(null, { alt: 'Example image', fallback: 'Add an image source' }), () => row([avatar({ name: 'Alex River' }), avatarStack([{ name: 'Sam Lee' }, { name: 'Robin North' }, { name: 'Max West' }])]), () => emoji('🧪', 'Experiment')][i](); break;
    case 'inputs': {
      node = [() => row(['default', 'primary', 'quiet', 'danger'].map(variant => button(variant, { variant, onClick: () => output.value = variant }))), () => stack(['text', 'number', 'textarea', 'search'].map(type => field(type, input({ type, placeholder: type })))), () => stack([select(['North', 'South'], { label: 'Single select' }), select(['North', 'South', 'West'], { label: 'Multiple select', multiple: true }), combobox(['North', 'South', 'West'], { onChange: selected => output.value = selected })]), () => stack([toggle('Checkbox'), toggle('Radio A', { kind: 'radio', name: entry.id }), toggle('Radio B', { kind: 'radio', name: entry.id }), toggle('Switch', { kind: 'switch' })]), () => stack([slider(), range({ low: 25, high: 75 })]), () => stack([field('Quantity', stepper({ value: 3, min: 0, max: 10, label: 'Quantity' })), field('At bound', stepper({ value: 0, min: 0, max: 0, label: 'Bounded quantity' }))]), () => colorPicker({ onInput: event => output.value = event.target.value }), () => stack([datePicker({ 'aria-label': 'Date' }), dateRange()]), () => fileDropZone({ multiple: true, onFiles: files => output.value = `${files.length} files selected; no upload` }), () => field('Project name', input({ required: true, placeholder: 'Native validation' }), { hint: 'Label and description are associated with the control.' })][i](); node = stack([node, output]); break;
    }
    case 'overlays': {
      const trigger = button('Try it'); node = stack([trigger, output]);
      if (i === 0) own(tooltip(trigger, 'Context that follows focus and hover.'));
      if (i === 1) own(popover(trigger, 'This is a native top-layer popover.'));
      if (i === 2) own(dropdown(trigger, [{ label: 'Inspect', action: () => output.value = 'Inspect selected' }, { label: 'Reset', action: () => output.value = 'Reset selected' }]));
      if (i === 3) { const menu = own(contextMenu(node, [{ label: 'Open', action: () => output.value = 'Open selected' }, { label: 'More', items: [{ label: 'Nested action', action: () => output.value = 'Nested selected' }] }])); trigger.replaceWith(menu.trigger); }
      if (i === 4 || i === 5) { const dialog = own((i === 4 ? modal : drawer)({ title: 'Reusable surface', content: field('A real input', input({ placeholder: 'Focus remains inside the modal' })) })); trigger.onclick = () => dialog.show(); }
      if (i === 6) trigger.onclick = () => cleanup.push(toast('Source refreshed', { action: { label: 'Inspect', run: () => output.value = 'Inspect notification' } }));
      if (i === 7) node = stack(['info', 'success', 'warning', 'danger'].map(tone => banner(`${tone}: this is a sample message`, { tone })));
      if (i === 8) node = row([spinner(), text('Loading')]);
      if (i === 9) node = stack([skeleton(), skeleton({ width: '65%' }), skeleton({ width: '80%' })]);
      if (i === 10) trigger.onclick = async () => output.value = await confirm({ message: 'Run this sample action?' }) ? 'Confirmed' : 'Cancelled';
      if (i === 11) node = emptyState({ title: 'Room for an idea', description: 'Connect a source when ready.', action: button('Add sample', { onClick: () => node.replaceChildren(status('Sample added')) }) }); break;
    }
    case 'navigation': {
      if (i === 0) node = breadcrumb([{ label: 'Base', href: './' }, { label: 'Library' }]);
      if (i === 1) node = pagination({ pages: 8, onChange: page => output.value = `Page ${page}` });
      if (i === 2) node = stack([sidebarItem({ label: 'Overview', href: '#', current: true, icon: icon('chart') }), sidebarItem({ label: 'Workbench', href: 'system.html' })]);
      if (i === 3) { const palette = own(commandPalette([{ label: 'Inspect data', action: () => output.value = 'Inspect selected' }, { label: 'Switch view', action: () => output.value = 'View selected' }])); node = button('Open command palette', { onClick: () => palette.show() }); }
      if (i === 4) node = workspaceSwitcher([{ value: 'lab', label: 'Lab workspace' }, { value: 'studio', label: 'Studio workspace' }], { onChange: id => output.value = id }); node = stack([node, output]); break;
    }
    case 'values': node = [() => row([value(12345.67, { type: 'currency' }), value(.184, { type: 'percent' }), value(true), value(null)]), () => { const view = stat(28450, { label: 'Demo value', animate: true, type: 'currency' }); cleanup.push(() => view.dispose()); return view; }, () => row([delta(.124), delta(-.035), delta(0)]), () => row([status('Live source', { live: true }), status('Needs review', { tone: 'warning' })]), () => row([chip('Tag', { kind: 'tag' }), chip('Chip', { kind: 'chip' }), chip('Pill')]), () => row([counter(8), counter(124)]), () => rating(4, { editable: true }), () => keyValue('Primary value', 12450, { type: 'currency' })][i](); break;
    case 'measures': node = measure(68, { kind: ['progress', 'ring', 'segmented', 'gauge', 'meter', 'score', 'bullet'][i], target: 80, segments: [38, 30, 32], label: entry.name }); break;
    case 'series': node = [() => sparkline(SAMPLES), () => miniBars(SAMPLES), () => heatStrip(SAMPLES), () => heatStrip(Array.from({ length: 84 }, (_, n) => n * 7 % 13), { calendar: true }), () => shareBar(ITEMS), () => rankList(ITEMS), () => timelineBar(FLIGHTS)][i](); break;
    case 'collections': node = [() => table(dataDescriptor(SAMPLE), { pageSize: 3 }), () => list(ITEMS, item => keyValue(item.label, item.value)), () => tree([{ label: 'Workspace', open: true, children: [{ label: 'Sources', children: [{ label: 'Local data' }] }, { label: 'Views' }] }]), () => cardGrid(dataDescriptor(SAMPLE)), () => kanban([{ id: 'a', label: 'Explore atoms', lane: 'Backlog' }, { id: 'b', label: 'Build a view', lane: 'Working' }]), () => timeline(EVENTS), () => gallery([{ label: 'Preview slot A' }, { label: 'Preview slot B' }]), () => richCell({ value: 12450, samples: SAMPLES, change: .124, type: 'currency' })][i](); break;
    case 'renderer': {
      if (i === 0) node = stack([autoValue(.72, { type: 'percent', label: 'Completion' }), autoValue(SAMPLES, { type: 'series' }), autoValue('Ready', { type: 'category' }), autoValue(true, { type: 'boolean' })]);
      if (i === 1) node = dataView(SAMPLE);
      if (i === 2) node = stack(['missing', 'loading', 'error'].map(state => dataState(dataDescriptor({ state, error: 'Sample data error' })))); break;
    }
    case 'chart-parts': {
      if (i === 0) { const examples = [['linear', [0, 100]], ['time', ['2026-11-01', '2026-11-05']], ['category', ['A', 'B', 'C']], ['log', [1, 1000]]]; node = stack(examples.map(([type, domain]) => svg(axis({ type, domain, range: [20, 260], length: 5 }).node, { width: 280, height: 28, label: `${type} axis` }))); }
      if (i === 1) node = svg(tick(100, 10, '100'), { width: 220, height: 35, label: 'Axis tick' });
      if (i === 2) node = svg([gridline(0, 10, 220, 10), gridline(0, 30, 220, 30)], { width: 220, height: 40, label: 'Chart gridlines' });
      if (i === 3) node = svg(axisLabel('Time / day', 110, 15), { width: 220, height: 25 });
      if ([4, 10].includes(i)) node = chartShell(SAMPLE);
      if ([5, 6].includes(i)) node = renderChart(SAMPLE);
      if (i === 7) node = svg(dataLabel('42.8', 110, 18), { width: 220, height: 30 });
      if (i === 8) node = svg(threshold(25, 220, 'Target 80'), { width: 220, height: 45 });
      if (i === 9) node = svg(annotation(100, 35, 'Source changed'), { width: 220, height: 50 });
      if (i === 11) node = stack(['missing', 'loading', 'error'].map(state => renderChart({ ...SAMPLE, rows: [], state, error: 'Sample chart error' })));
      if (node.dispose) cleanup.push(() => node.dispose()); break;
    }
    case 'marks': {
      const mark = [() => marks.bar({ x: 20, y: 15, width: 80, height: 45 }), () => marks.line([[0, 50], [40, 25], [80, 35], [120, 10]]), () => marks.area([[0, 50], [40, 25], [80, 35], [120, 10]], 65), () => marks.point({ x: 70, y: 30, radius: 12 }), () => marks.arc({ cx: 60, cy: 38, outer: 30, inner: 18, start: -1.57, end: 3.1 }), () => marks.heatCell({ x: 40, y: 10, width: 50, height: 50, opacity: .65 }), () => marks.flowLink({ path: 'M0,50 C60,50 60,15 120,15', thickness: 12 }), () => marks.candle({ x: 60, high: 5, low: 65, open: 45, close: 20, width: 18 })][i](); node = svg(mark, { width: 150, height: 75, label: entry.name }); break;
    }
    case 'charts': {
      const types = ['line', 'area', 'grouped-bar', 'donut', 'bubble', 'heatmap', 'funnel', 'sankey', 'radar', 'treemap', 'geo'];
      const source = i === 7 ? { ...SAMPLE, links: [{ source: 'Visit', target: 'Browse', value: 80 }, { source: 'Visit', target: 'Leave', value: 20 }, { source: 'Browse', target: 'Buy', value: 25 }, { source: 'Browse', target: 'Leave', value: 55 }] } : i === 10 ? { title: 'Sample locations', x: 'name', y: ['value'], rows: [{ name: 'West', longitude: -122, latitude: 38, value: 80 }, { name: 'East', longitude: -74, latitude: 41, value: 55 }, { name: 'Europe', longitude: 12, latitude: 49, value: 60 }] } : SAMPLE;
      node = renderChart(source, { type: types[i] }); cleanup.push(() => node.dispose?.()); if ([2, 3, 4].includes(i)) { node = chartShell(source, { type: types[i] }); cleanup.push(() => node.dispose()); } break;
    }
    case 'chart-shell': node = i === 0 ? element('pre', {}, JSON.stringify(dataDescriptor(SAMPLE), null, 2)) : chartShell(SAMPLE); if (node.dispose) cleanup.push(() => node.dispose()); note = i === 4 ? 'PNG and PDF export the visible graph. Copy link includes its data and view state.' : ''; break;
    case 'panels': case 'canvas': node = stack([text('Use the shared workspace bench below.'), link(`Try ${entry.name.toLowerCase()} ↓`, '#workspace-bench')]); break;
    case 'motion': {
      const sample = button(i === 5 ? 'Drag, release' : 'Replay'), visual = i === 2 ? sparkline(SAMPLES) : element('div', { style: { background: 'var(--accent)', color: 'var(--on-accent)', padding: '4px', borderRadius: '3px' } }, i === 0 ? '0' : 'Shared information'); node = stack([sample, visual]); let cancel = () => {};
      const run = () => { cancel(); cancel = [() => numberTicker(visual, 0, 12450), () => barGrow(visual), () => lineDraw(visual.querySelector('path')), () => stagger([sample, visual]), () => hoverLift(sample), () => springOnDrag(sample)][i](); }; if (i >= 4) run(); else sample.onclick = run; cleanup.push(() => cancel()); break;
    }
    case 'ambient': {
      const sample = element('div', { style: { padding: '16px', borderRadius: '4px', minHeight: '55px' } }, entry.name), control = button('Enable effect'); let stop; control.onclick = () => { if (stop) { stop(); stop = undefined; control.textContent = 'Enable effect'; } else { stop = ambient(sample, ['gradient', 'grain', 'glow', 'shimmer'][i]); control.textContent = 'Stop effect'; } }; node = stack([sample, control]); cleanup.push(() => stop?.()); break;
    }
    case 'rewards': {
      if (i < 3) { node = button(['Celebrate', 'Unlock badge', 'Click for ripple'][i]); let stop = () => {}; if (i === 2) stop = clickRipple(node); else node.onclick = () => { stop(); stop = i === 0 ? confetti(node) : badgePop(node); }; cleanup.push(() => stop()); }
      if (i === 3) node = streakFlame(7); if (i === 4) node = medal('First milestone'); if (i === 5) node = emojiReaction(); break;
    }
    case 'personality': {
      if (i === 0) node = emptyState({ title: 'Ready for an idea', art: emptyArt() });
      if (i === 1) node = mascotSlot(emoji('🧪', 'Lab mascot'));
      if (i === 2) node = themeSwatches({ update: patch => document.documentElement.dataset.theme = patch.theme });
      if (i === 3) { node = panelShell({ title: 'Local accent', body: status('Only this surface') }); node.append(accentPicker(node)); }
      if (i === 4) { const sound = own(new SoundCues()); node = row([toggle('Enable sound (off by default)', { onChange: event => sound.enabled = event.target.checked }), button('Play cue', { onClick: () => sound.play().catch(error => output.value = error.message) }), output]); } break;
    }
    case 'business': { const index = entry.group === 'Ads and growth' ? i : i + 10; node = compose(BUSINESS_PRESETS[index]); if (node.dispose) cleanup.push(() => node.dispose()); note = 'Illustrative data. This preset configures general atoms; it defines no component.'; break; }
    default: throw new Error(`No example for ${entry.demo}`);
  }
  if (!node) throw new Error(`Missing example: ${entry.id}`);
  return result(node, () => cleanup.forEach(dispose => dispose()), note);
}

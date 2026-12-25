import { element } from './ui.js';

/**
 * Frost-themed task progress bar atom.
 * The bar IS the item — all info lives inside. Icon sits outside in a circle badge.
 * Caller owns state; .update() pushes new values.
 */
export function taskProgress({
  label = '',
  stepCurrent = 0,
  stepTotal = 0,
  elapsed = 0,
  progress = 0,
  state = 'active',
} = {}) {
  const icon = element('span', { 'data-atom': 'task-progress-icon', 'aria-hidden': 'true' });
  const fillEl = element('span', { 'data-atom': 'task-progress-fill' });
  const glowEl = element('span', { 'data-atom': 'task-progress-glow' });
  const edgeDot = element('span', { 'data-atom': 'task-progress-edge' });

  const taskNameEl = element('span', { 'data-atom': 'task-progress-label' });
  const subLineEl = element('span', { 'data-atom': 'task-progress-sub' });
  const rotatorInner = element('span', { 'data-atom': 'task-progress-rotator-inner' }, [taskNameEl, subLineEl]);
  const rotator = element('span', { 'data-atom': 'task-progress-rotator' }, [rotatorInner]);

  const elapsedEl = element('span', { 'data-atom': 'task-progress-elapsed' });
  const pctEl = element('span', { 'data-atom': 'task-progress-pct' });
  const rightSide = element('span', { 'data-atom': 'task-progress-right' }, [elapsedEl, pctEl]);

  const innerOverlay = element('span', { 'data-atom': 'task-progress-inner' }, [rotator, rightSide]);

  const crystalsEl = element('span', { 'data-atom': 'task-progress-crystals' });
  for (let i = 0; i < 8; i++) {
    const c = element('span', { 'data-atom': 'task-progress-crystal' });
    c.style.left = (Math.random() * 100) + '%';
    c.style.top = (Math.random() * 100) + '%';
    c.style.animationDelay = (Math.random() * 2) + 's';
    c.style.animationDuration = (1.2 + Math.random() * 1.2) + 's';
    crystalsEl.append(c);
  }

  const track = element('span', { 'data-atom': 'task-progress-track' }, [fillEl]);
  const barWrap = element('span', { 'data-atom': 'task-progress-bar' }, [glowEl, track, innerOverlay, crystalsEl, edgeDot]);

  const root = element('span', {
    'data-atom': 'task-progress',
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
  }, [icon, barWrap]);

  let rotatorState = 0;
  let rotatorTimer = null;
  let disposed = false;

  function setIcon(s) {
    if (s === 'done') {
      icon.dataset.state = 'done';
      icon.innerHTML = '';
      icon.append(makeSVG('check'));
    } else if (s === 'pending') {
      icon.dataset.state = 'pending';
      icon.innerHTML = '';
      icon.append(makeSVG('pending'));
    } else {
      icon.dataset.state = 'active';
      icon.innerHTML = '';
      icon.append(makeSVG('bolt'));
    }
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.round(seconds));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function render(values) {
    const p = Math.max(0, Math.min(100, Math.round(values.progress)));
    root.setAttribute('aria-valuenow', String(p));
    root.setAttribute('aria-label', values.label || 'Task progress');
    root.dataset.state = values.state;

    fillEl.style.width = p + '%';
    if (values.state === 'done') {
      fillEl.dataset.state = 'done';
      glowEl.style.width = '0';
      edgeDot.style.opacity = '0';
    } else {
      fillEl.dataset.state = '';
      glowEl.style.width = p + '%';
      edgeDot.style.left = p + '%';
      edgeDot.style.opacity = p > 2 ? '1' : '0';
    }

    taskNameEl.textContent = values.label;
    subLineEl.textContent = values.stepTotal > 0
      ? `${values.stepCurrent} / ${values.stepTotal}`
      : '';
    elapsedEl.textContent = formatTime(values.elapsed);
    pctEl.textContent = values.state === 'done' ? 'done' : p + '%';

    setIcon(values.state);
  }

  function startRotation() {
    if (rotatorTimer) return;
    rotatorTimer = setInterval(() => {
      if (disposed) return;
      rotatorState = rotatorState === 0 ? 1 : 0;
      rotatorInner.style.transform = `translateY(${rotatorState ? '-16px' : '0'})`;
    }, 3500);
  }

  function stopRotation() {
    if (rotatorTimer) { clearInterval(rotatorTimer); rotatorTimer = null; }
  }

  render({ label, stepCurrent, stepTotal, elapsed, progress, state });
  startRotation();

  root.update = (next = {}) => {
    if (disposed) return;
    if (next.label !== undefined) label = next.label;
    if (next.stepCurrent !== undefined) stepCurrent = next.stepCurrent;
    if (next.stepTotal !== undefined) stepTotal = next.stepTotal;
    if (next.elapsed !== undefined) elapsed = next.elapsed;
    if (next.progress !== undefined) progress = next.progress;
    if (next.state !== undefined) state = next.state;
    render({ label, stepCurrent, stepTotal, elapsed, progress, state });
  };

  root.dispose = () => {
    if (disposed) return;
    disposed = true;
    stopRotation();
  };

  return root;
}

function makeSVG(type) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  if (type === 'check') {
    path.setAttribute('d', 'M2.5 6.5L5 9L9.5 3.5');
    path.setAttribute('stroke-linejoin', 'round');
  } else if (type === 'pending') {
    path.setAttribute('d', 'M6 3v3.5H8.5');
  } else {
    path.setAttribute('d', 'M6.5 1.5L4.5 6h3l-2 4.5');
  }
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linecap', 'round');
  svg.append(path);
  return svg;
}

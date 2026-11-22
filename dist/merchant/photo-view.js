import { element, image } from '../atoms/ui.js';
import { button, select, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { banner, spinner } from '../atoms/overlays.js';

/** Application composition of existing Base atoms; owns ephemeral object URLs. */
export function createPhotoView({ source }) {
  const root = element('section', { className: 'merchant-photos', 'aria-label': 'Item photos', 'data-merchant': 'photos' });
  let objectURL;
  function release() { if (objectURL) URL.revokeObjectURL(objectURL); objectURL = null; root.replaceChildren(); }
  root.update = state => {
    release();
    root.hidden = state.phase === 'disconnected';
    root.setAttribute('aria-busy', String(state.phase === 'listing' || state.phase === 'loading'));
    if (root.hidden) return;
    root.append(element('h2', {}, 'Item photos'));
    if (state.photos.length) {
      const picker = select(state.photos.map((photo, index) => ({ value: photo.id,
        label: `${index + 1}. ${photo.filename || 'Photo'}${photo.removedAt ? ' (removed)' : ''}` })), {
        value: state.selectedId || state.photos[0].id, label: 'Photo', disabled: state.phase === 'listing',
        onChange: () => source.select(picker.value),
      });
      const current = state.photos.find(photo => photo.id === state.selectedId);
      const variant = select([{ value: 'original', label: 'Original' }, ...(current?.aiPath ? [{ value: 'ai', label: 'AI version' }] : [])], {
        value: state.variant, label: 'Photo version', disabled: state.phase === 'listing', onChange: () => source.select(picker.value, variant.value),
      });
      root.append(stack([field('Photo', picker), field('Photo version', variant)], { direction: 'row', className: 'merchant-photo-controls' }));
      if (current?.removedAt) root.append(banner('Removed photo · preserved history', { tone: 'warning' }));
      if (current?.uploadStatus !== undefined && current.uploadStatus !== 'uploaded') root.append(element('p', {}, `Upload status: ${current.uploadStatus}`));
    }
    if (state.phase === 'listing' || state.phase === 'loading') root.append(spinner('Loading photos'));
    else if (state.phase === 'empty') root.append(element('p', { role: 'status' }, 'No photos attached to this item.'));
    else if (state.phase === 'error') root.append(banner('Photo could not be loaded. Retry, or sign in again if your session has expired.', { tone: 'danger' }));
    else if (state.phase === 'ready') {
      objectURL = URL.createObjectURL(state.blob);
      const current = state.photos.find(photo => photo.id === state.selectedId), label = state.variant === 'ai' ? 'AI version' : 'Original';
      root.append(element('figure', {}, [image(objectURL, { alt: `${label}: ${current?.filename || 'Item photo'}` }),
        element('figcaption', {}, `${label} · ${current?.filename || 'Item photo'}`)]));
    }
    if (!['listing', 'loading'].includes(state.phase)) root.append(button(state.photos.length ? 'Reload photo' : 'Reload photos', {
      onClick: () => state.selectedId ? source.select(state.selectedId, state.variant) : source.refresh(),
    }));
    if (state.nextOffset !== null && state.phase !== 'listing') root.append(button('Load more photos', { onClick: () => source.more() }));
  };
  root.dispose = release;
  root.update(source.state);
  return root;
}

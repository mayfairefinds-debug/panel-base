// Space registry barrel: imports every space entry and exports the flat array.
// Add a new space by creating a file in this directory and adding it here.

import defaultSpace from './default.js';
import library from './library.js';
import features from './features.js';
import game from './game.js';
import music from './music.js';
import draw from './draw.js';
import notes from './notes.js';
import spineView from './spine-view.js';

export const SPACE_ENTRIES = Object.freeze([
  defaultSpace,
  library,
  features,
  game,
  music,
  draw,
  notes,
  spineView,
]);

// Configuration layout registry: where each configuration's panels sit by default.
// One entry per configuration label. A user's Save layout overrides an entry; ↺ returns to it.
// Positions are percentages of the workspace (x/w relative to width, y/h to height).
// CSS resolves them at layout time, so panels adapt to any screen size.

/** Bar panels a tool configuration keeps. The demo bars (live feed, demo navigation, demo controls) are hidden. */
export const TOOL_CONFIGURATION_BARS = Object.freeze(['bar-brand', 'bar-clock', 'bar-personal']);

const floating = (x, y, w, h) => ({x, y, w, h, edge: null, open: true});
const flyout = (edge, x, y, w, h) => ({x, y, w, h, edge, open: false});

export const CONFIGURATION_LAYOUTS = Object.freeze({
  default: null,

  library: {panels: {
    'feature-library':      floating(5, 7, 56, 85),
    'feature-capabilities': floating(32, 12, 36, 55),
  }},

  features: {panels: {
    'feature-host': floating(30, 15, 40, 65),
  }},

  // Project/bank left, scene center, hierarchy/inspector right.
  game: {panels: {
    'game-project-panel':     floating(1, 7, 22, 30),
    'game-bank-panel':        floating(1, 39, 22, 52),
    'game-scene-panel':       floating(24, 7, 50, 82),
    'game-hierarchy-panel':   floating(76, 7, 23, 52),
    'game-inspector-panel':   flyout('right', 76, 7, 24, 82),
    'game-definitions-panel': flyout('left', 2, 10, 36, 80),
    'game-notebook-panel':    flyout('left', 3, 14, 34, 72),
    'game-preview-panel':     flyout('bottom', 13, 14, 40, 80),
    'game-dataset-panel':     flyout('left', 1, 7, 36, 68),
    'game-flowchart-panel':   flyout('bottom', 38, 7, 44, 68),
    'asset-browser-panel':    floating(2, 7, 32, 82),
    'sprite-editor-panel':    floating(36, 7, 38, 82),
  }},

  // I/O left, transport/timeline center, tools right.
  music: {panels: {
    'music-audio-panel':     floating(1, 7, 28, 32),
    'music-midi-panel':      floating(1, 41, 28, 28),
    'music-transport-panel': floating(31, 7, 30, 34),
    'music-timeline-panel':  floating(31, 43, 46, 38),
    'music-tracks-panel':    flyout('left', 1, 72, 28, 40),
    'music-samples-panel':   floating(31, 83, 24, 36),
    'music-pads-panel':      floating(56, 83, 20, 36),
    'music-clips-panel':     flyout('right', 63, 7, 26, 48),
    'music-bindings-panel':  flyout('right', 63, 57, 26, 36),
  }},

  // Tools left, canvas center, color/layers right, preview/assets far right.
  draw: {panels: {
    'draw-tools-panel':     floating(1, 7, 13, 34),
    'draw-canvases-panel':  floating(1, 43, 13, 25),
    'draw-selection-panel': floating(1, 70, 13, 22),
    'draw-canvas-panel':    floating(15, 7, 44, 82),
    'draw-color-panel':     floating(60, 7, 19, 48),
    'draw-layers-panel':    floating(60, 57, 19, 35),
    'draw-preview-panel':   floating(80, 7, 19, 48),
    'draw-assets-panel':    floating(80, 57, 19, 35),
    'draw-animation-panel': flyout('bottom', 15, 90, 44, 22),
  }},
});

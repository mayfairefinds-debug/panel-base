// Tool registry barrel: imports every tool entry and exports the flat array.
// Add a new tool by creating a file in this directory and adding it here.

import featureLibrary from './feature-library.js';
import featureCapabilities from './feature-capabilities.js';
import featureHost from './feature-host.js';

import gameProjectPanel from './game-project-panel.js';
import gameBankPanel from './game-bank-panel.js';
import gameScenePanel from './game-scene-panel.js';
import gameHierarchyPanel from './game-hierarchy-panel.js';
import gameInspectorPanel from './game-inspector-panel.js';
import gameDefinitionsPanel from './game-definitions-panel.js';
import gameNotebookPanel from './game-notebook-panel.js';
import gamePreviewPanel from './game-preview-panel.js';
import gameDatasetPanel from './game-dataset-panel.js';
import gameFlowchartPanel from './game-flowchart-panel.js';
import assetBrowserPanel from './asset-browser-panel.js';
import spriteEditorPanel from './sprite-editor-panel.js';

import musicAudioPanel from './music-audio-panel.js';
import musicMidiPanel from './music-midi-panel.js';
import musicTransportPanel from './music-transport-panel.js';
import musicTimelinePanel from './music-timeline-panel.js';
import musicTracksPanel from './music-tracks-panel.js';
import musicSamplesPanel from './music-samples-panel.js';
import musicPadsPanel from './music-pads-panel.js';
import musicClipsPanel from './music-clips-panel.js';
import musicBindingsPanel from './music-bindings-panel.js';

import drawCanvasPanel from './draw-canvas-panel.js';
import drawToolsPanel from './draw-tools-panel.js';
import drawColorPanel from './draw-color-panel.js';
import drawLayersPanel from './draw-layers-panel.js';
import drawAnimationPanel from './draw-animation-panel.js';
import drawPreviewPanel from './draw-preview-panel.js';
import drawAssetsPanel from './draw-assets-panel.js';
import drawCanvasesPanel from './draw-canvases-panel.js';
import drawSelectionPanel from './draw-selection-panel.js';

import notesCapturePanel from './notes-capture-panel.js';
import notesExplorerPanel from './notes-explorer-panel.js';
import notesStatsPanel from './notes-stats-panel.js';

import taskQueuePanel from './task-queue-panel.js';
import apkExportPanel from './apk-export-panel.js';

import spineListPanel from './spine-list-panel.js';
import spineDetailPanel from './spine-detail-panel.js';
import spineFlowchartPanel from './spine-flowchart-panel.js';
import spineSearchPanel from './spine-search-panel.js';
import dictionaryPanel from './dictionary-panel.js';

export const TOOL_ENTRIES = Object.freeze([
  featureLibrary,
  featureCapabilities,
  featureHost,

  gameProjectPanel,
  gameBankPanel,
  gameScenePanel,
  gameHierarchyPanel,
  gameInspectorPanel,
  gameDefinitionsPanel,
  gameNotebookPanel,
  gamePreviewPanel,
  gameDatasetPanel,
  gameFlowchartPanel,
  assetBrowserPanel,
  spriteEditorPanel,

  musicAudioPanel,
  musicMidiPanel,
  musicTransportPanel,
  musicTimelinePanel,
  musicTracksPanel,
  musicSamplesPanel,
  musicPadsPanel,
  musicClipsPanel,
  musicBindingsPanel,

  drawCanvasPanel,
  drawToolsPanel,
  drawColorPanel,
  drawLayersPanel,
  drawAnimationPanel,
  drawPreviewPanel,
  drawAssetsPanel,
  drawCanvasesPanel,
  drawSelectionPanel,

  notesCapturePanel,
  notesExplorerPanel,
  notesStatsPanel,

  taskQueuePanel,
  apkExportPanel,

  spineListPanel,
  spineDetailPanel,
  spineFlowchartPanel,
  spineSearchPanel,
  dictionaryPanel,
]);

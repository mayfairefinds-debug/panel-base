// Convenience entry point. Import individual files to use only the parts you need.
export { BasePanel } from './components/panels.js';
export { BaseTooltip } from './components/tooltip.js';
export { BaseMetric } from './components/metric.js';
export { BaseDisplay } from './components/display.js';
export { BaseContent } from './components/content.js';
export { DataChannel } from './core/data.js';
export { PanelWorkspace } from './components/workspace.js';
export { BasePreview } from './components/preview.js';
export { attachHoverPanel } from './components/hover-panel.js';
export * from './atoms.js';
export { createNoteWidget } from './components/note-widget.js';
export { Notebook } from './core/notes.js';
export { attachInputInformation } from './components/input-information.js';
export { inputInformationSettings } from './components/input-settings.js';
export { InformationRecord, InputInfoSettings } from './core/input-information.js';

export { createProfileEditor } from './components/profile-editor.js';
export { createCommunicationMethods } from './components/communication-methods.js';

export { createTokenPacks } from './components/token-packs.js';

export { itemCollection } from './components/item-collection.js';

export {workspaceSettings} from './components/workspace-settings.js';

export {panelGroupControls} from './components/panel-groups.js';

export {userFunctionArea} from './components/user-functions.js';

export {panelHeaderTabs} from './components/panel-header-tabs.js';

// Opt-in trusted feature host; composition, layout and grouping stay PanelBase-owned.
export { FeatureHost } from './components/feature-host.js';
export { featureManifest } from './core/feature-contract.js';
export { AtomCapabilityRegistry } from './core/atom-capabilities.js';

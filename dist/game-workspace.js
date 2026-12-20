import {createArtworkThumbnails} from './components/asset-thumbnails.js';
import {gameProjectRepository} from './game-project.js';
import {createGameSource} from './game-source.js';
import {mountGameProjectPanel} from './game-project-panel.js';
import {mountGameBankPanel} from './game-bank-panel.js';
import {mountGameHierarchyPanel} from './game-hierarchy-panel.js';
import {mountGameScenePanel} from './game-scene-panel.js';

import {mountGameInspectorPanel} from './game-inspector-panel.js';
import {mountGameDefinitionsPanel} from './game-definitions-panel.js';
import {mountGamePreviewPanel} from './game-preview-panel.js';

// Composition only: each tool accepts its source independently.
export function mountGameWorkspace({projectPanel,bankPanel,scenePanel,hierarchyPanel,inspectorPanel,definitionsPanel,notebookPanel,previewPanel,repository,source,assetRepository}){
 const ownsSource=!source;source??=createGameSource(repository??gameProjectRepository());
 const stops=[];
 try{
  stops.push(mountGameProjectPanel(projectPanel,source,{assetRepository}));
  const thumbnails=assetRepository?createArtworkThumbnails(assetRepository):null;
  stops.push(mountGameBankPanel(bankPanel,source,{assetRepository,thumbnails}));
  stops.push(mountGameScenePanel(scenePanel,source,{thumbnails}));
  if(hierarchyPanel)stops.push(mountGameHierarchyPanel(hierarchyPanel,source));
  if(inspectorPanel)stops.push(mountGameInspectorPanel(inspectorPanel,source));
  if(definitionsPanel)stops.push(mountGameDefinitionsPanel(definitionsPanel,source));
  if(notebookPanel)stops.push(mountGameDefinitionsPanel(notebookPanel,source,{kinds:['note'],label:'Project notebook'}));
  if(previewPanel)stops.push(mountGamePreviewPanel(previewPanel,source));
 }catch(error){stops.reverse().forEach(stop=>stop());if(ownsSource)source.dispose();throw error;}
 return {source,dispose(){stops.splice(0).reverse().forEach(stop=>stop());if(ownsSource)source.dispose();}};
}

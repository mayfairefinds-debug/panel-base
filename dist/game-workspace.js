import {gameProjectRepository} from './game-project.js';
import {createGameSource} from './game-source.js';
import {mountGameProjectPanel} from './game-project-panel.js';
import {mountGameBankPanel} from './game-bank-panel.js';
import {mountGameHierarchyPanel} from './game-hierarchy-panel.js';
import {mountGameScenePanel} from './game-scene-panel.js';

// Composition only: each tool accepts its source independently.
export function mountGameWorkspace({projectPanel,bankPanel,scenePanel,hierarchyPanel,repository=gameProjectRepository(),source=createGameSource(repository)}){
 const stops=[];
 try{
  stops.push(mountGameProjectPanel(projectPanel,source));
  stops.push(mountGameBankPanel(bankPanel,source));
  stops.push(mountGameScenePanel(scenePanel,source));
  if(hierarchyPanel)stops.push(mountGameHierarchyPanel(hierarchyPanel,source));
 }catch(error){stops.reverse().forEach(stop=>stop());throw error;}
 return {source,dispose(){stops.splice(0).reverse().forEach(stop=>stop());}};
}

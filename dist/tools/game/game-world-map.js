import {element} from '../../atoms/ui.js';
import {button} from '../../atoms/inputs.js';
// Local authoring coordinates, not a mandated runtime topology or projection.
export function gameWorldMap(snapshot,source){
 const p=snapshot.project,root=element('div',{'aria-label':'World extent map'});if(!p)return root;
 const located=p.scenes.filter(s=>Number.isFinite(s.x)&&Number.isFinite(s.y));
 if(!located.length){root.append(element('p',{},'Set scene World X / World Y in properties to place extents on the authoring map. Unplaced scenes remain accessible in the scene selector and hierarchy.'));return root;}
 const minX=Math.min(...located.map(s=>s.x)),minY=Math.min(...located.map(s=>s.y)),maxX=Math.max(...located.map(s=>s.x+s.width*(s.cellSize??1))),maxY=Math.max(...located.map(s=>s.y+s.height*(s.cellSize??1))),w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY);
 const map=element('div',{style:{position:'relative',height:'230px',border:'1px solid var(--line)',overflow:'hidden'}});
 for(const s of located){const node=button(s.name,{'aria-label':'World extent '+s.name,'aria-pressed':String(snapshot.sceneId===s.id),title:s.name+' · '+s.x+', '+s.y+' · '+(s.loaded===false?'unloaded':'loaded'),style:{position:'absolute',left:(s.x-minX)/w*90+'%',top:(s.y-minY)/h*80+'%',width:Math.max(8,s.width*(s.cellSize??1)/w*90)+'%',height:Math.max(12,s.height*(s.cellSize??1)/h*80)+'%',overflow:'hidden'},onClick:()=>source.selectScene(snapshot,s.id)});map.append(node);}
 root.append(element('p',{},'Authoring extents in supplied project units. Unspecified origins are excluded.'),map);
 return root;
}

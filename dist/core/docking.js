/** Finite edge geometry shared by panels, tabs and workspace layout. */
export const DOCK_EDGES = Object.freeze({
  left: Object.freeze({ axis: 'x', sign: -1, anchor: 'left', opposite: 'right', openIcon: 'chevron-right', closeIcon: 'chevron-left' }),
  right: Object.freeze({ axis: 'x', sign: 1, anchor: 'right', opposite: 'left', openIcon: 'chevron-left', closeIcon: 'chevron-right' }),
  top: Object.freeze({ axis: 'y', sign: -1, anchor: 'top', opposite: 'bottom', openIcon: 'chevron-down', closeIcon: 'chevron-up' }),
  bottom: Object.freeze({ axis: 'y', sign: 1, anchor: 'bottom', opposite: 'top', openIcon: 'chevron-up', closeIcon: 'chevron-down' }),
});

export function tabOffsets(lengths, { start = 20, gap = 8 } = {}) {
  if (![start, gap, ...lengths].every(value => Number.isFinite(value) && value >= 0)) {
    throw new TypeError('Tab sizes, start and gap must be finite nonnegative numbers');
  }
  let position = start;
  return lengths.map(length => { const offset = position; position += length + gap; return offset; });
}

/** Preserve order and measured sizes while wrapping overflowing edge tabs. */
export function tabPositions(lengths,{available,start=20,gap=8,laneSize=28}={}){
 if(![available,start,gap,laneSize,...lengths].every(v=>Number.isFinite(v)&&v>=0))throw new TypeError('Finite nonnegative tab packing bounds required');
 let offset=start,lane=0;
 return lengths.map(length=>{if(offset>start&&offset+length>available){offset=start;lane++;}const position={offset,laneOffset:lane*(laneSize+gap)};offset+=length+gap;return position;});
}

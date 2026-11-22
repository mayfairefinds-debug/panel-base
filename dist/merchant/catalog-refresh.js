/** Application-owned read cadence. No retry of failures and no background paging. */
export function createCatalogRefresh({source,isVisible=()=>false,isPaused=()=>false,schedule=setInterval,cancel=clearInterval}) {
  const timer=schedule(()=>{
    const state=source.state;
    if(state.phase!=='ready'||state.extraPages||state.warnings?.length||!isVisible()||isPaused())return;
    (source.refreshStore||source.refresh)();
  },30000);
  return {dispose(){cancel(timer);}};
}

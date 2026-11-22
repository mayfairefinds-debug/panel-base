export function formSettingsMatch(expected,actual){
  if(!expected?.profiles||!actual?.profiles)return false;
  const tabs=value=>(value.custom||[]).map(tab=>[tab.id,tab.label,tab.category||tab.label]);
  if(JSON.stringify(tabs(expected))!==JSON.stringify(tabs(actual)))return false;
  return Object.entries(expected.profiles).every(([id,profile])=>Array.isArray(profile.entryFields)&&Array.isArray(actual.profiles[id]?.entryFields)&&JSON.stringify(profile.entryFields)===JSON.stringify(actual.profiles[id].entryFields));
}

export function verifySavedForms(expected,response){
  if(!formSettingsMatch(expected?.intake?.types,response?.preferences?.intake?.types))throw Error('The app server did not retain your form choices. Your local choices are kept. Restart Right2Inv and save again.');
}

export function preferCachedSettings(cached,remote){
  if(!cached||!Number.isSafeInteger(cached.updatedAt)||cached.updatedAt<=0)return false;
  if(cached.updatedAt>(remote?.updatedAt||0))return true;
  // Older servers discarded entryFields without changing the save timestamp.
  const hasChoices=Object.values(cached.intake?.types?.profiles||{}).some(profile=>Array.isArray(profile.entryFields));
  return hasChoices&&cached.updatedAt===remote?.updatedAt&&!formSettingsMatch(cached.intake?.types,remote.intake?.types);
}

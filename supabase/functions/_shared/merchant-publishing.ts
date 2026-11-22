import {approvalPlan} from './channel-policy.mjs';
// Resolve company defaults then the caller's existing per-user overrides.
export async function publicationPlan(admin:any,userId:string,workspaceId:string,item:any,channels:any[]) {
  const [personal,company]=await Promise.all([
    admin.from('mayfaire_preferences').select('preferences').eq('workspace_id',workspaceId).eq('user_id',userId).maybeSingle(),
    admin.from('workspace_preferences').select('preferences').eq('workspace_id',workspaceId).maybeSingle(),
  ]);
  if(personal.error)throw personal.error;if(company.error)throw company.error;
  const defaults=company.data?.preferences?.publishing?.channels||{},overrides=personal.data?.preferences?.publishing?.channels||{};
  const merged=Object.fromEntries([...new Set([...Object.keys(defaults),...Object.keys(overrides)])].map(id=>[id,{...defaults[id],...overrides[id]}]));
  return approvalPlan(item,channels,{channels:merged});
}

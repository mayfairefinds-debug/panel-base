import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preferences} from '../dist/merchant/legacy/preferences.mjs';
import {formSettingsMatch,verifySavedForms,preferCachedSettings} from '../dist/merchant/legacy/src/settings-sync.mjs';

function settings(){return preferences({updatedAt:100,intake:{types:{custom:[{id:'custom_rings',label:'My rings'}],profiles:{custom_rings:{entryFields:['origin','condition','metalTestScope']},auto:{entryFields:['magnet']}}}}});}
test('save acknowledgement must retain every tab field choice and name',()=>{
 const expected=settings(),oldServer=structuredClone(expected);
 for(const profile of Object.values(oldServer.intake.types.profiles))delete profile.entryFields;
 assert.throws(()=>verifySavedForms(expected,{preferences:oldServer}),/did not retain/);
 assert.equal(formSettingsMatch(expected.intake.types,oldServer.intake.types),false);
 assert.doesNotThrow(()=>verifySavedForms(expected,{preferences:structuredClone(expected)}));
 const renamed=structuredClone(expected);renamed.intake.types.custom[0].label='Wrong name';assert.throws(()=>verifySavedForms(expected,{preferences:renamed}));
});
test('same-timestamp cached form choices recover from a stripped account save without overriding newer settings',()=>{
 const cached=settings(),stripped=structuredClone(cached);
 for(const profile of Object.values(stripped.intake.types.profiles))delete profile.entryFields;
 assert.equal(preferCachedSettings(cached,stripped),true);
 assert.equal(preferCachedSettings(cached,preferences(stripped)),true);
 assert.equal(preferCachedSettings(cached,{...stripped,updatedAt:101}),false);
 assert.equal(preferCachedSettings(cached,cached),false);
 assert.equal(preferCachedSettings(null,cached),false);
});

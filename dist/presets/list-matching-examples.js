// Fictional, explicitly supplied catalogs. Domain identity belongs in configurations.
export const LIST_MATCHING_EXAMPLES = Object.freeze(Object.fromEntries([
  ['card', 'River Guardian', 'Dawn', 'Dusk'],
  ['jewelry', 'Silver pendant', 'Round', 'Oval'],
  ['equipment', 'Torque driver', 'Small', 'Large'],
].map(([domain, name, first, second]) => [domain, {
  fields:[{key:'name', caseSensitive:false}, {key:'version', caseSensitive:true}],
  items:[{id:`${domain}-1`, values:{name, version:first}}, {id:`${domain}-2`, values:{name, version:second}}],
  text:`2\t${domain}-1\n${name}\n${name.slice(0, 5)}\nUnlisted source`,
}])));

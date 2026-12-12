# Layered world and portable character identity

Date: 2026-12-12. Owner-approved design concepts; implementation not yet scheduled. This is game design, not a change to Panel-Base core or current development priorities.

## Layered world

Retain 2D tile-based rendering while allowing geographical locations to have multiple vertical layers (X/Y/Z). Support surface, mountains, elevated structures, caves, underground regions, deep underground and underwater areas. Layers may be sparse and independently loaded. Connect them with stairs, slopes, entrances, tunnels and other explicit transitions. Mountains may contain caves; towns may have sewers; underground passages may connect distant regions. The editor should support selecting a location and navigating its vertical layers alongside existing map hierarchy and zoom. Elevation and layer identity should not be confused with rendering order.

## Bring your own character

Players can create original characters or bring characters they have invested in from other games. Preserve identity and history, not merely appearance. Illustrative examples: a prestige-59 Call of Duty soldier with their loadout, a trained Pikachu, a Zelda-series adventurer, or a completely original character. Different players can bring different origins into the same party or battle. These examples are design illustrations, not licensed integrations.

Preserve original source data separately from translated game mechanics: origin, name, history, prestige, level, achievements, training, equipment, loadout, abilities, traits and weaknesses. Use a common character schema and source-specific adapters to translate these into shared world rules without assuming source levels are equivalent or granting automatic dominance. Support manual recreation, supported save-file imports, authorized APIs and native character creation. Preserve provenance and distinguish verified from self-reported data. Respect source permissions and asset licensing; no particular franchise integration is guaranteed.

## Individual significance

Special does not mean more powerful. Characters can be individually significant because of unique combinations of origin, history, capabilities, individuality and subsequent development. Two characters from the same source can differ based on prior training and experiences. Imported identity is a starting point, not a predetermined destination. Continue development through actual experiences, natural tendencies and player preferences rather than fixed classes alone.

Different characters need not fight identically: ammunition and positioning, elemental energy, stamina, equipment and healing can coexist under shared interaction rules. Reward noncombat capabilities as well: flying reaches highlands, digging reveals passages, aquatic abilities enable submerged exploration, engineering repairs machinery, electricity powers structures, healing sustains expeditions, tracking discovers hidden entrances or creatures. A weak combatant may be invaluable for exploration. A soldier who spends months exploring caves may develop into an underground specialist.

## Design principles

- Characters can originate anywhere.
- Every character has the potential to become individually significant.
- The world rewards diversity of capabilities, not just combat strength.
- Preserve the player's investment while allowing meaningful continued progression.

## Tool/game separation

Reusable World Developer capabilities: vertical map layers, cross-layer links, character schemas, import adapters and translation editing. Game-specific design: geography, environmental interactions, character identities, combat balance and progression. Keep the existing 2D commitment and do not reorder the established development queue. Exact layer representation, balance rules, import formats and licensing arrangements remain open implementation decisions.

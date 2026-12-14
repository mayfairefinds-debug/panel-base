# Game design — playable program

Inherits [PANELBASE.md](../PANELBASE.md). The game is a program built on panel-base, consuming content produced by the [Game Developer configuration](GAME-DEVELOPER.md). This document describes what the player experiences. No engine, platform, art style or final rules are chosen.

Status: exploration and pre-development. Research and design only.

## Vision

A 2D world where you and your creatures live and get better at different things together. The example that makes it click: you fish and cook while your team trains nearby, one creature keeps the others healed, and you can step in when something goes wrong.

High ratio of gameplay possibilities to unique assets. Ten times more interaction per asset is the aspiration. Graphics are not the primary reason for wanting to play. The underlying systems create depth; simple 2D art communicates it.

## Three reference games

| Game | What to keep | What to change |
|---|---|---|
| **Pokémon** | Building a team, growing attached to a starter, 2v2, interacting moves, nearby free healing, depth from simple 2D art | Player mostly walks and watches; too much dialogue and repeated travel; random encounters that interrupt |
| **Old School RuneScape** | Character with own skills and XP; fishing, cooking, woodcutting, crafting; short intro then freedom | Having tools but being told you can't try because your level is too low; no big spend-your-points screen |
| **Palia** | A place to walk around, customize and build; a home and life beyond fighting | Not its visual style or 3D production burden; player should still feel like an active participant |

Other references (not foundations): WoW for partially guided starts and old talent feel. Skyrim as a warning against dropping the player in a city with too little direction. Chess for positioning and trying both sides. These inform design, not content to reproduce.

## Player

The player is a lighter RuneScape-style character: own HP, skills, equipment and something to do in a fight. Not a silent bystander, but not the whole show either. Being active doesn't mean having more dialogue.

Everyone starts with the same basic capabilities. **Specializing gives you something and costs you something.** Example: a tank might get one tank companion; another build might get two companions but lose direct healing. Resting, food, potions or companions could fill gaps. Exact limits open.

**Solo has to work.** Useful recovery without turning play into mandatory survival chores.

Possible shared entity model: player, companion, NPC and wildlife share attributes, conditions, actions, positions and relationships. Capabilities and control differ. This is a design hypothesis, not an engine decision.

## Creatures and training

- Companions can fight, heal each other and gain XP independently. You can fish, cook, cut trees or craft nearby and take over when you need to.
- Two of the same creature can turn out differently because of what they actually lived through. A Water creature that spent the game facing Grass might learn to fight more defensively, not just end up at a higher level.
- Training preferences are weights, not orders. You influence a creature's growth; its tendencies, experiences and choices still matter.
- Try sparring against your own creatures, or controlling both sides. Useful practice or XP, without making it the best way to grind everything.

### Companion behavior

A team's behavior is part of its build. Possible settings: heal below an HP threshold, prioritize lowest-health ally, stay within a radius, protect the player, retreat at critical health, choose targets or roles. These are illustrative, not finalized.

Companions may be attackers, defenders, healers, gatherers or utility specialists without mandatory classes. The same action system should support autonomous behavior, direct control and manual intervention. A self-sustaining team should feel like an earned configuration rather than a scripted free reward.

### Training modes

Companion sparring, player-versus-companion, team practice, control both sides, configured independent practice, ability and terrain testing. No arbitrary training cap assumed; progress should be worthwhile but not broken. Diminishing XP from trivial opponents; lower-level opponents may remain useful for materials.

## Combat

Positioning, healing roles, fast tanks, weird builds that win through interactions, not just hitting harder. Poison, sleep, draining health, damage bonuses against status, hazards and forced swaps are examples being explored, not a fixed list.

Attacks can have range, shape, direction, duration and an effect on the world. Fire spreading differently in wind or rain; electricity through water; ice making a walkable surface.

Keep the art simple: 2D, reusable motions and effects, depth under the hood. Around 150 creatures and four moves was a starting thought, not a locked roster or cap.

### Open combat decisions

- Dedicated arenas vs battles in the world vs temporary boundaries vs combination
- How much the player directly controls
- Turn-based vs real-time vs hybrid timing
- Shared action model across all combat modes

## Skills, items and crafting

Keep XP. Let skill change how well you do the work, not just whether the game lets you start. A new player who knows what they're doing should have a hard but real chance of making something excellent.

Concrete example: **a 108-bead mala.** Collect beads, make or get string and wax, assemble it, and maybe break the string or lose some beads partway through. Go get replacements rather than reducing the whole thing to one recipe click.

Items can change how a system works, not just add stats. The EXP Reamplifier inspired an item that changes who gets training XP or how it's distributed. Defaults should work out of the box; deeper settings are there if you want them. No monetization decision.

## Attributes and cross-system relevance

Attributes should have meaningful uses beyond damage calculations:

- Strength → combat, mining, carrying
- Precision → accuracy, crafting
- Agility → dodging, traversal
- Endurance → fighting, sustained work
- Perception → detection, tracking
- Heat resistance → fire defense, volcanic exploration
- Water affinity → water abilities, fishing
- Recovery → sustained work and combat

These are candidate relationships, not a final stat list. Low-level creatures, resources, equipment and earlier talents retain niche value. Usefulness arises from coherent rules, not artificial bonuses.

An attack may emit heat, force, electricity or other effects without knowing every outcome. Material and environmental systems determine reactions: fire ignites dry vegetation, rain weakens it, wind spreads it, electricity conducts through water, ice creates a walkable surface, impacts damage weak structures, heat melts snow. Same effect definitions serve combat, campfires, climate and tools.

## Progression

### Vertical (getting stronger)

Both player and companions develop. Talent specialization: old-school WoW talents tailored, niche, trained, min-maxed. A useful specialist is best for a particular team, task or environment, not best at everything. Potential inputs: natural traits, learned actions, training, equipment, talents, behavior settings. Hybrid builds should be possible.

### Horizontal (new capabilities)

Acquiring new strategies, specializations and activities. Endgame may involve refining coordination, equipment, talents and techniques rather than discarding earlier content. A jeweler can be a competent fighter without maximizing every profession.

### Activity loop

Explore → gather → craft → develop builds → train → recover/prepare → explore. This is a network of activities, not a required linear sequence. Fishing, cooking, woodcutting, jewelry crafting, combat and construction support one another. Avoid mandatory grinding.

### Economy

Parallel training and production increase resource output. Distinguish material drops from currency creation. Track sources and sinks separately. Food, crafting, building, training supplies and upgrades consume resources. Trading between players is not a currency sink by itself. A self-sustaining team farming low-level enemies can be legitimate. Inflation is not claimed solved.

## World

### Structure

A 2D world that loads in sections but should feel continuous. Shape elevation, mountains, volcanoes, climate and wind at world scale, then zoom into interesting places. Broad terrain, walking and precise battle placement don't all need the same grid size.

Climate and terrain affect creatures, resources and what people can make. Wildlife may migrate, reproduce and react to changes.

### Living world

Meaningful activity between destinations and battles rather than walking until a random encounter appears. NPC intentions, schedules, destinations; wildlife movement and interactions; environmental changes. Avoid simulating everything continuously without gameplay benefit. Full simulation nearby, simpler state far away, persistent summaries for unloaded areas.

### Building and home

A place you can customize and build in. A home and life in the world beyond fighting.

### Multiplayer

**Local first, multiplayer optional.** Worlds can be different but connected through shared landmarks or rules. Play alone, with friends or with groups without requiring everyone in the same copy. Owning land, working in town to move out, building locally and bringing things into a shared world. Conflict resolution: solve it with a mechanic and consequences, not a blanket "you can't."

## The first hour

**Start in a city.** A short quest introduces a few mechanics by having you use them. Let branches reconverge; use shops, people, objects and side quests to hint at deeper systems. Give the player enough direction to know what they could do next, then let them leave. Things they see in the world should hint at things they might eventually make themselves.

## Pokémon study reference

Handwritten note observations preserved for reference. These are observations, not requirements.

- Battle presentation: idle sprite, one or two motions, repeated damage feedback, similar animation per move. A slight motion, impact, sound and numerical change may be sufficient.
- Character sprite: four directions, two to five other motions. Creatures: idle, walk/follow.
- Reference counts: Gen I 151 creatures / 165 moves / 15 types / 5 stats; Gen II 251 / 251 / 17 / 6. Four equipped moves, parties of six. Four independent DVs. Treat as historical comparison, not design targets.
- Study their purpose before adopting them: what differentiates two individuals, what changes through training, what controls action outcomes, what creates meaningful decisions, what information the player actually needs.

## Getting more gameplay from less content

Increase useful combinations rather than counts:

- One motion used by many creature sprites and many actions
- One terrain tile with varying movement properties, moisture or temperature
- One action with different outcomes based on position or environment
- One building template placed in several locations with different inhabitants
- One climate rule influencing multiple biomes and resource distributions
- One entity definition with individual attributes instead of a different species for every variation
- One editing system used at multiple scales and potentially by players

For every new idea ask: Does it add an interesting decision? Can it use something already in the bank? Does it require unique art? Can the player understand its consequences? Does it create needless simulation or authoring complexity?

## Open decisions

| Area | Status |
|---|---|
| World shape and topology | Planet/globe concept; size, projection, seams undecided |
| Art style and tile sizes | 2D direction; specifics open |
| Combat mode and timing | Arena vs world vs hybrid; turn-based vs real-time open |
| Creature count and types | ~150 is a reference, not a target |
| Move system | Four is a reference count; action system open |
| NPC activity and persistence | More activity desired; behavior/persistence open |
| Progression curves | Level caps, XP curves, endgame open |
| Player creation scope | Desired; permissions and limits open |
| Technology stack | No engine, language or data format chosen |
| Multiplayer architecture | Local first; connectivity and shared state open |
| Economy and trading | Sources and sinks identified; balance untested |
| Setting and narrative | Not yet chosen |

## Source discipline

- User statements and handwritten notes are the basis. Pokémon numbers are observations, not mandatory targets.
- Technical options and examples labeled "proposed" are brainstorming, not decisions.
- Preserve competing ideas until the owner chooses. A note is not a feature ticket.
- Current phase: capture, research, compare, refine. No coding, assets or final game rules yet.

## Source notes

Derived from the world design notebook notes 01, 10, 12, 13, 14, 15, 16, 18, 21, 22, 23, 24, 25, 26, 27 and the full game-design-working-notes.md narrative (sections 1–11). Shared concerns with the editor (notes 06, 07, 08, 11, 13, 17) are described here from the gameplay perspective and in [GAME-DEVELOPER.md](GAME-DEVELOPER.md) from the authoring perspective.

Original notes, handwritten photographs and full narrative preserved in `world-design-notebook-updated.zip`.

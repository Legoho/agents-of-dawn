// Agents of Dawn rules tables used by the module code.
// Source: the Agents of Dawn rules docs (first drafts, December 2026).

export const MODULE_ID = "agents-of-dawn";

export const ABILITIES = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };

/* ------------------------------------------------------------------ Skills (Skills doc) */
// group: core | lore | trade | magic | modern
export const SKILLS = [
  { id: "acrobatics", label: "Acrobatics", ability: "dex", acp: true, group: "core" },
  { id: "animalHandling", label: "Animal Handling", ability: "wis", group: "core" },
  { id: "athletics", label: "Athletics", ability: "str", acp: true, group: "core" },
  { id: "diplomacy", label: "Diplomacy", ability: "cha", group: "core" },
  { id: "flyting", label: "Flyting", ability: "cha", group: "core" },
  { id: "guile", label: "Guile", ability: "cha", group: "core" },
  { id: "healing", label: "Healing", ability: "wis", group: "core" },
  { id: "intimidate", label: "Intimidate", ability: "cha", altAbility: "str", group: "core" },
  { id: "linguistics", label: "Linguistics", ability: "int", trained: true, group: "core" },
  { id: "perception", label: "Perception", ability: "wis", group: "core" },
  { id: "perform", label: "Perform", ability: "cha", group: "core" },
  { id: "seafaring", label: "Seafaring", ability: "wis", group: "core" },
  { id: "senseMotive", label: "Sense Motive", ability: "wis", group: "core" },
  { id: "stealth", label: "Stealth", ability: "dex", acp: true, group: "core" },
  { id: "survival", label: "Survival", ability: "wis", group: "core" },
  { id: "thievery", label: "Thievery", ability: "dex", acp: true, trained: true, group: "core" },
  { id: "loreGods", label: "Lore (Gods)", ability: "int", trained: true, group: "lore" },
  { id: "loreRealms", label: "Lore (Nine Realms)", ability: "int", trained: true, group: "lore" },
  { id: "loreSagas", label: "Lore (Sagas)", ability: "int", trained: true, group: "lore" },
  { id: "loreLaw", label: "Lore (Law)", ability: "int", trained: true, group: "lore" },
  { id: "loreNature", label: "Lore (Nature)", ability: "int", trained: true, group: "lore" },
  { id: "loreDead", label: "Lore (Dead and Monsters)", ability: "int", trained: true, group: "lore" },
  { id: "craft", label: "Craft", ability: "int", group: "trade", specialty: true, alwaysClass: true },
  { id: "profession", label: "Profession", ability: "wis", group: "trade", specialty: true, alwaysClass: true, trained: true },
  { id: "runelore", label: "Runelore", ability: "int", trained: true, group: "magic" },
  { id: "namesight", label: "Namesight", ability: "wis", trained: true, group: "magic" },
  { id: "rites", label: "Rites", ability: "cha", trained: true, group: "magic" },
  { id: "computers", label: "Computers", ability: "int", trained: true, group: "modern", modern: true },
  { id: "electronics", label: "Electronics", ability: "int", trained: true, group: "modern", modern: true },
  { id: "engineering", label: "Engineering", ability: "int", trained: true, group: "modern", modern: true },
  { id: "science", label: "Science", ability: "int", trained: true, group: "modern", modern: true },
  { id: "medicine", label: "Medicine", ability: "wis", trained: true, group: "modern", modern: true },
  { id: "vehicles", label: "Vehicles", ability: "dex", trained: true, group: "modern", modern: true },
  { id: "investigation", label: "Investigation", ability: "int", trained: true, group: "modern", modern: true },
  { id: "tactics", label: "Tactics", ability: "int", trained: true, group: "modern", modern: true },
];
export const SKILL_GROUPS = {
  core: "Core skills of Midgard", lore: "Lore skills", trade: "Crafts and trades",
  magic: "Magic skills", modern: "Modern skills (world hoppers)",
};
export const LORE_IDS = ["loreGods", "loreRealms", "loreSagas", "loreLaw", "loreNature", "loreDead"];

export const KIT_MODIFIERS = [
  { id: "none", label: "No kit (simple tasks only, −5)", mod: -5 },
  { id: "improvised", label: "Improvised kit (−2)", mod: -2 },
  { id: "proper", label: "Proper modern kit (+0)", mod: 0 },
  { id: "workshop", label: "Workshop or lab (+2)", mod: 2 },
];

/* ------------------------------------------------------------------ Classes (Classes & Skills docs) */
// tradition: runic | name | divine | skald (divine if ordained, Name if not) | null
// caster: full (tier 9) | partial (tier 6) | half (tier 4)
export const CLASSES = {
  berserker: { label: "Berserker", match: ["berserker"], tradition: null, ranks: 4, gold: "3d6",
    skills: ["acrobatics", "animalHandling", "athletics", "flyting", "intimidate", "loreNature", "perception", "seafaring", "survival"] },
  godi: { label: "Goði / Gyðja", match: ["goði", "godi", "gyðja", "gydja"], tradition: "divine", caster: "full", ranks: 2, gold: "4d6",
    skills: ["diplomacy", "healing", "linguistics", "loreGods", "loreLaw", "loreRealms", "loreSagas", "rites", "senseMotive"] },
  namespeaker: { label: "Namespeaker", match: ["namespeaker"], tradition: "name", caster: "full", ranks: 2, gold: "2d6",
    skills: ["guile", "intimidate", "loreDead", "loreRealms", "namesight", "perception", "senseMotive"] },
  oathsworn: { label: "Oathsworn", match: ["oathsworn"], tradition: "divine", caster: "half", ranks: 2, gold: "5d6",
    skills: ["animalHandling", "diplomacy", "flyting", "healing", "loreGods", "loreLaw", "rites", "senseMotive"] },
  runeCarver: { label: "Rune Carver", match: ["rune carver", "rune-carver", "runecarver"], tradition: "runic", caster: "full", ranks: 4, gold: "2d6",
    skills: ["linguistics", ...LORE_IDS, "perception", "runelore", "thievery"] },
  runeWarrior: { label: "Rune-Warrior", match: ["rune-warrior", "rune warrior"], tradition: "runic", caster: "half", ranks: 2, gold: "4d6",
    skills: ["athletics", "flyting", "intimidate", "loreRealms", "perception", "runelore", "seafaring", "survival"] },
  seidrSeer: { label: "Seiðr-seer", match: ["seiðr", "seidr"], tradition: "name", caster: "partial", ranks: 2, gold: "4d6",
    skills: ["acrobatics", "athletics", "intimidate", "loreDead", "loreRealms", "namesight", "senseMotive"] },
  shieldMaiden: { label: "Shield-Maiden / Huskarl", match: ["shield-maiden", "shield maiden", "huskarl"], tradition: null, ranks: 2, gold: "5d6",
    skills: ["animalHandling", "athletics", "flyting", "intimidate", "loreSagas", "seafaring", "survival"] },
  skald: { label: "Skald", match: ["skald"], tradition: "skald", caster: "partial", ranks: 6, gold: "3d6",
    skills: ["acrobatics", "diplomacy", "flyting", "guile", "intimidate", "linguistics", ...LORE_IDS, "perception", "perform", "senseMotive", "stealth"] },
  wanderer: { label: "Wanderer", match: ["wanderer"], tradition: "divine", caster: "full", ranks: 6, gold: "3d6",
    skills: ["acrobatics", "animalHandling", "athletics", "diplomacy", "healing", "loreNature", "loreRealms", "perception", "rites", "seafaring", "senseMotive", "stealth", "survival", "thievery"] },
};

/* ------------------------------------------------------------------ Backgrounds (Backgrounds doc) */
export const BACKGROUNDS = {
  fieldMedic: { label: "Field Medic", era: "earthborn", skills: ["medicine", "science"], feature: "Triage" },
  programmer: { label: "Programmer", era: "earthborn", skills: ["computers", "electronics"], feature: "Stack Trace" },
  archaeologist: { label: "Archaeologist", era: "earthborn", skills: ["investigation", "science"], feature: "Read the Sagas" },
  soldier: { label: "Soldier", era: "earthborn", skills: ["tactics", "medicine"], feature: "Drilled" },
  reenactor: { label: "Reenactor", era: "earthborn", skills: ["engineering", "investigation"], feature: "Knows the Customs" },
  ashChild: { label: "Ash-child", era: "sagaborn", skills: ["survival", "loreDead"], feature: "Grew Up in Ruins" },
  freedThrall: { label: "Freed Thrall", era: "sagaborn", skills: ["stealth", "senseMotive"], feature: "Unseen in the Hall" },
  fosterling: { label: "Jarl's Fosterling", era: "sagaborn", skills: ["diplomacy", "loreLaw"], feature: "Fosterage Bond" },
  oarMate: { label: "Oar-mate", era: "sagaborn", skills: ["seafaring", "athletics"], feature: "Ship-kin" },
  templeRaised: { label: "Temple-raised", era: "sagaborn", skills: ["rites", "loreGods"], feature: "Marked by the Faith" },
  apprentice: { label: "Traveler's Apprentice", era: "sagaborn", skills: ["linguistics", "perception"], feature: "Taught Early" },
};
export const ERAS = { sagaborn: "Saga-born (born on Midgard)", earthborn: "Earthborn (taken from Earth in 2010)" };

export const TECH_TIERS = [
  "Tier 0 — Saga age", "Tier 1 — Forge-dawn", "Tier 2 — Rune-engines", "Tier 3 — Lightning-age", "Tier 4 — Weave of Yggdrasil",
];

/* ------------------------------------------------------------------ Alignment (Core rules) */
export const COURAGE = ["Bold", "Steady", "Wary"];
export const WIT = ["Cunning", "Practical", "Forthright"];
export const ALIGNMENTS = [
  ["Wolf", "Eagle", "Bear"],
  ["Raven", "Stag", "Horse"],
  ["Serpent", "Squirrel", "Ox"],
];
export const ALIGNMENT_BLURBS = {
  Wolf: "Strikes first, by a plan nobody saw coming.",
  Eagle: "Takes big risks when the prize is worth it, by whatever route works.",
  Bear: "Goes straight at the problem, in the open, and says so first.",
  Raven: "Keeps their nerve, watches and acts on what others do not know.",
  Stag: "The middle way: neither reckless nor timid, neither sly nor blunt.",
  Horse: "Dependable and plain-spoken; does the work in front of them.",
  Serpent: "Stays hidden, waits and wins by guile.",
  Squirrel: "A survivor: reads danger early and always keeps a way out.",
  Ox: "Patient and honest; trusts proven ways and avoids needless fights.",
};

/* ------------------------------------------------------------------ Glory (Combat doc) */
export const GLORY_MAX = 5;
export const GLORY_EARN = [
  { id: "boast", label: "Fulfil a boast", value: 2 },
  { id: "drop", label: "Drop a foe whose CR ≥ your level", value: 1 },
  { id: "crit", label: "Critical hit against a dangerous foe", value: 1 },
  { id: "takeHit", label: "Take a hit meant for an ally", value: 1 },
  { id: "hold", label: "Hold a doorway, bridge or shield wall alone for a round", value: 1 },
  { id: "saga", label: "A skald's saga of the battle", value: 1 },
  { id: "nature", label: "True to nature (alignment cost you)", value: 1 },
];
export const GLORY_SPEND = [
  { id: "reroll", cost: 1, label: "Reroll one attack, maneuver or save", action: "Free" },
  { id: "block", cost: 1, label: "Shield block without spending your immediate action", action: "Free" },
  { id: "inspire", cost: 1, label: "Give an ally +2 on their next attack or save", action: "Swift" },
  { id: "move", cost: 2, label: "One extra move action this turn (once per round)", action: "Free" },
  { id: "standFast", cost: 2, label: "Stand fast: stay up at 0 HP or below until the end of your next turn", action: "Free" },
  { id: "stabilise", cost: 1, label: "Stabilise while dying", action: "Free" },
  { id: "standard", cost: 3, label: "One extra standard action this turn (once per fight)", action: "Free" },
];

/* ------------------------------------------------------------------ Wounds (Combat doc) */
export const WOUNDS = [
  { id: 1, label: "Cracked ribs", effect: "−2 on Fort saves and Concentration checks" },
  { id: 2, label: "Gashed sword arm", effect: "−2 on melee attacks with that arm" },
  { id: 3, label: "Broken shield hand", effect: "Cannot use a shield" },
  { id: 4, label: "Hamstrung", effect: "Speed halved, no charging" },
  { id: 5, label: "Blow to the head", effect: "−2 on Will saves and Int-based checks; Name casters +1 Strain at the start of each fight" },
  { id: 6, label: "Deep bleeding", effect: "1 damage at the start of each turn in combat until treated (DC 15 Heal)" },
  { id: 7, label: "Lost eye or ear", effect: "−2 Perception; permanent unless healed by tier 6+ magic" },
  { id: 8, label: "Scar of honour", effect: "No penalty; +1 Glory at the start of each session while the story is told" },
];

/* ------------------------------------------------------------------ Magic (Magic doc) */
export const TRADITIONS = {
  runic: { label: "Runic magic", ability: "int", skill: "runelore" },
  name: { label: "Name magic", ability: "wis", skill: "namesight" },
  divine: { label: "Divine magic", ability: "cha", skill: "rites" },
};

// Full-caster base slots per day, index [level-1][tier]
export const FULL_SLOTS = [
  [3, 1], [4, 2], [4, 2, 1], [4, 3, 2], [4, 3, 2, 1], [4, 3, 3, 2], [4, 4, 3, 2, 1], [4, 4, 3, 3, 2],
  [4, 4, 4, 3, 2, 1], [4, 4, 4, 3, 3, 2], [4, 4, 4, 4, 3, 2, 1], [4, 4, 4, 4, 3, 3, 2],
  [4, 4, 4, 4, 4, 3, 2, 1], [4, 4, 4, 4, 4, 3, 3, 2], [4, 4, 4, 4, 4, 4, 3, 2, 1], [4, 4, 4, 4, 4, 4, 3, 3, 2],
  [4, 4, 4, 4, 4, 4, 4, 3, 2, 1], [4, 4, 4, 4, 4, 4, 4, 3, 3, 2], [4, 4, 4, 4, 4, 4, 4, 4, 3, 3],
  [4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
];
export const MAX_TIER = { full: 9, partial: 6, half: 4 };

// Improvising benchmarks (Magic doc)
export const BENCHMARKS = [
  null,
  { single: "3d6", area: "2d6", burst: "10-ft burst", duration: "1 min / level" },
  { single: "5d6", area: "3d6", burst: "15-ft burst", duration: "1 min / level" },
  { single: "8d6", area: "6d6", burst: "20-ft burst", duration: "10 min / level" },
  { single: "10d6", area: "8d6", burst: "30-ft burst", duration: "10 min / level" },
  { single: "12d6", area: "10d6", burst: "40-ft burst", duration: "1 hour / level" },
  { single: "15d6", area: "12d6", burst: "60-ft burst", duration: "1 hour / level" },
  { single: "18d6", area: "15d6", burst: "100-ft burst", duration: "1 day / level" },
  { single: "20d6", area: "18d6", burst: "Quarter mile", duration: "1 day / level" },
  { single: "25d6", area: "20d6", burst: "One mile", duration: "Permanent" },
];

export const STRAIN_STAGES = [
  { min: 0, id: "none", label: "None", effect: "No symptoms", conc: 0, wisSkill: 0, allSkill: 0, condition: null },
  { min: 3, id: "headache", label: "Headache", effect: "−1 on Concentration checks and Wisdom-based skill checks", conc: -1, wisSkill: -1, allSkill: 0, condition: null },
  { min: 6, id: "fever", label: "Fever", effect: "Fatigued; −2 on Concentration checks and Wisdom-based skill checks", conc: -2, wisSkill: -2, allSkill: 0, condition: "fatigued" },
  { min: 9, id: "highFever", label: "High fever", effect: "Exhausted; −4 on Concentration checks and all skill checks", conc: -4, wisSkill: 0, allSkill: -4, condition: "exhausted" },
  { min: 12, id: "delirium", label: "Delirium", effect: "As high fever; at the start of each turn, Will save (DC 10 + Strain) or act confused for 1 round", conc: -4, wisSkill: 0, allSkill: -4, condition: "exhausted" },
];

export const OVERSPEAK = [
  { id: "extend", label: "Extend its duration", feat: "Extend Spell" },
  { id: "widen", label: "Widen its area", feat: "Widen Spell" },
  { id: "maximize", label: "Maximize its damage", feat: "Maximize Spell" },
  { id: "second", label: "Add a second target", feat: null },
];

export const SURGES = [
  null,
  { label: "Echo", effect: "The spell happens twice; the caster picks the second target" },
  { label: "Overflow", effect: "Effect is maximized, but the caster takes 1d6 damage per tier" },
  { label: "Bleed", effect: "A second known Name colours the spell (fire becomes fire and frost)" },
  { label: "Wrong shape", effect: "The effect takes a shape the caster half-imagined: a cone becomes a wall" },
  { label: "Mirror", effect: "The caster is also affected, at half strength" },
  { label: "Lost word", effect: "The caster cannot use this Name until the next rest" },
  { label: "Whisper", effect: "The Name speaks a true and unsettling truth to the caster" },
  { label: "Listener", effect: "Something in another world hears the Name and notices the caster" },
  { label: "Wildfire", effect: "Effect spreads 10 ft per tier beyond what was intended" },
  { label: "Stillborn", effect: "The spell fails and the slot is lost" },
  { label: "Clarity", effect: "The spell works perfectly and Strain resets to 0" },
  { label: "Awakened Name", effect: "The caster may learn a new Form from this Name for free" },
];

export const BUGS = [
  null,
  { label: "Wrong target scope", effect: "Ward + Bearer protects whoever carries the stave, including the thief who takes it" },
  { label: "Trigger too broad", effect: "Fire + Area + When struck goes off at the first thrown pebble" },
  { label: "Trigger never met", effect: "At dusk, in the sunless halls under the mountain" },
  { label: "Effect too literal", effect: "Mend + Touched \"mends\" a broken arm in the position it currently sits" },
  { label: "Loop", effect: "The effect repeats each round until the stave is destroyed" },
  { label: "Inverted modifier", effect: "Longer attaches to range instead of duration" },
];

export const PRIESTHOODS = {
  council: { label: "Asgardian Council", bonus: "sacred", enemy: "children" },
  children: { label: "Children of the End", bonus: "profane", enemy: "council" },
  tree: { label: "Wanderers of the World Tree", bonus: "sacred", enemy: null },
};

export const PETITION_RESULTS = {
  grace: { label: "Grace", text: "The intent is honored and the god adds something: a lasting blessing, an omen, a second effect." },
  granted: { label: "Granted", text: "The intent is honored, coloured by the god's nature." },
  interpreted: { label: "Interpreted", text: "The god fulfils the words through its own bias, not the caster's intent." },
  price: { label: "Price", text: "The god names a price (an oath, a sacrifice, a task); the petition takes effect only once it is paid. Refusing costs 1 Favor." },
};

/* ------------------------------------------------------------------ Degrees (Core rules) */
export const DEGREES = {
  check: ["Critical failure", "Failure", "Success", "Critical success"],
  attack: ["Bad miss", "Miss", "Hit", "Critical hit"],
};

/* ------------------------------------------------------------------ PF1e registrations */
// Languages and creature subtypes used by the Agents of Dawn races, added to PF1e's lists at start-up.
export const PF1_LANGUAGES = {
  Norse: "Norse", "Dvergmál": "Dvergmál", "Álfamál": "Álfamál", "Jötunmál": "Jötunmál", "Vanamál": "Vanamál",
  "Helmál": "Helmál", "Múspellsmál": "Múspellsmál", "Marmál": "Marmál", "Huldumál": "Huldumál",
};
export const PF1_SUBTYPES = {
  "dvergr": "Dvergr", "álfr": "Álfr", "hel-touched": "Hel-touched", "draugr": "Draugr", "half-undead": "Half-undead",
  "dwarf-wrought": "Dwarf-wrought", "half-construct": "Half-construct", "dragon-blooded": "Dragon-blooded",
};
export const SKILL_PACK = `${MODULE_ID}.aod-skills`;

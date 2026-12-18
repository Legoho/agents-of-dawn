// Everything Agents of Dawn stores lives in actor flags under "agents-of-dawn".
// PF1e values are only read (ability modifiers, level, ACP, AC, HP, saves), never written,
// so the module keeps working if PF1e changes its internals.
import { MODULE_ID, CLASSES, FULL_SLOTS, MAX_TIER, STRAIN_STAGES, SKILLS, BACKGROUNDS } from "./config.mjs";

export function defaultData() {
  return {
    glory: 1,
    boasts: [],
    wounds: [],
    alignment: { courage: 1, wit: 1, marks: { courage: 0, wit: 0 } },
    era: "sagaborn",
    background: "",
    firstMonth: false,
    notes: "",
    skills: {},
    customSkills: [],
    classOverride: "",
    traditions: { runic: false, name: false, divine: false },
    cl: { runic: null, name: null, divine: null },
    casterType: { runic: "", name: "", divine: "" },
    slots: { runic: {}, name: {}, divine: {} },
    slotMax: { runic: {}, name: {}, divine: {} },
    // runic
    runesKnown: [],
    freeModFeats: [],
    builder: { tier: 1, runes: [] },
    recipes: [],
    staves: [],
    // name
    strain: 0,
    namesKnown: [],
    formsKnown: [],
    lostNames: [],
    // divine
    patron: "",
    ordained: false,
    favor: 0,
    freePetitionUsed: false,
  };
}

export function getData(actor) {
  const stored = actor.getFlag(MODULE_ID, "data") ?? {};
  return foundry.utils.mergeObject(defaultData(), foundry.utils.deepClone(stored), { inplace: false });
}

/** Update part of the stored data. `changes` uses dot paths relative to the data root. */
export async function setData(actor, changes) {
  const update = {};
  for (const [k, v] of Object.entries(changes)) update[`flags.${MODULE_ID}.data.${k}`] = v;
  return actor.update(update);
}

/* --------------------------------------------------------------- PF1e reads (defensive) */
const get = foundry.utils.getProperty;

export function abilityMod(actor, abl) {
  const a = get(actor, `system.abilities.${abl}`) ?? {};
  if (Number.isFinite(a.mod)) return a.mod;
  const total = a.total ?? a.value;
  return Number.isFinite(total) ? Math.floor((total - 10) / 2) : 0;
}

export function classLevels(actor) {
  const out = {};
  for (const item of actor.items ?? []) {
    if (item.type !== "class") continue;
    const lvl = Number(get(item, "system.level") ?? 0) || 0;
    const key = matchClass(item.name);
    if (key) out[key] = (out[key] ?? 0) + lvl;
  }
  return out;
}

export function matchClass(name) {
  const n = (name ?? "").toLowerCase();
  for (const [key, c] of Object.entries(CLASSES)) if (c.match.some((m) => n.includes(m))) return key;
  return null;
}

export function characterLevel(actor) {
  const lvl = get(actor, "system.details.level.value");
  if (Number.isFinite(lvl) && lvl > 0) return lvl;
  const sum = Object.values(classLevels(actor)).reduce((a, b) => a + b, 0);
  return sum || 1;
}

export function armorCheckPenalty(actor) {
  const v = get(actor, "system.attributes.acp.total") ?? get(actor, "system.attributes.acp.gear") ?? 0;
  return Math.abs(Number(v) || 0);
}

export function hp(actor) {
  const h = get(actor, "system.attributes.hp") ?? {};
  return { value: Number(h.value ?? 0), max: Number(h.max ?? 0) };
}

export function defenses(actor) {
  return {
    ac: get(actor, "system.attributes.ac.normal.total"),
    touch: get(actor, "system.attributes.ac.touch.total"),
    flat: get(actor, "system.attributes.ac.flatFooted.total"),
    cmd: get(actor, "system.attributes.cmd.total"),
  };
}

export function saveBonus(actor, save) {
  const v = get(actor, `system.attributes.savingThrows.${save}.total`);
  return Number.isFinite(v) ? v : 0;
}

export function hasStatus(actor, id) {
  try {
    if (actor.statuses?.has?.(id)) return true;
    const c = get(actor, `system.attributes.conditions.${id}`);
    return c === true;
  } catch { return false; }
}

/* --------------------------------------------------------------- Derived numbers */
export function strainStage(strain) {
  let stage = STRAIN_STAGES[0];
  for (const s of STRAIN_STAGES) if (strain >= s.min) stage = s;
  return stage;
}

/** Which traditions an actor uses: from PF1e class items, plus manual toggles on the Saga sheet. */
export function traditionsOf(actor, data = getData(actor)) {
  const levels = classLevels(actor);
  const out = { runic: data.traditions.runic, name: data.traditions.name, divine: data.traditions.divine };
  for (const key of Object.keys(levels)) {
    const t = CLASSES[key].tradition;
    if (t === "skald") out[data.ordained ? "divine" : "name"] = true;
    else if (t) out[t] = true;
  }
  return out;
}

/** Caster level per tradition = levels in that tradition's classes (Magic doc), unless overridden. */
export function casterLevel(actor, tradition, data = getData(actor)) {
  const override = data.cl?.[tradition];
  if (Number.isFinite(override) && override !== null) return override;
  const levels = classLevels(actor);
  let cl = 0;
  for (const [key, lvl] of Object.entries(levels)) {
    let t = CLASSES[key].tradition;
    if (t === "skald") t = data.ordained ? "divine" : "name";
    if (t === tradition) cl += lvl;
  }
  return cl;
}

export function casterType(actor, tradition, data = getData(actor)) {
  if (data.casterType?.[tradition]) return data.casterType[tradition];
  const levels = classLevels(actor);
  let best = "";
  const rank = { "": 0, half: 1, partial: 2, full: 3 };
  for (const key of Object.keys(levels)) {
    let t = CLASSES[key].tradition;
    if (t === "skald") t = data.ordained ? "divine" : "name";
    if (t === tradition && rank[CLASSES[key].caster] > rank[best]) best = CLASSES[key].caster;
  }
  return best || "full";
}

/** Slots per tier. Full casters get the Magic doc table plus PF1e bonus slots; others use the manual max. */
export function slotTable(actor, tradition, data = getData(actor)) {
  const cl = casterLevel(actor, tradition, data);
  const type = casterType(actor, tradition, data);
  const mod = abilityMod(actor, { runic: "int", name: "wis", divine: "cha" }[tradition]);
  const maxTier = MAX_TIER[type] ?? 9;
  const rows = [];
  for (let t = 0; t <= maxTier; t++) {
    let base = 0;
    if (type === "full" && cl > 0) base = FULL_SLOTS[Math.min(cl, 20) - 1][t] ?? 0;
    const bonus = t >= 1 && mod >= t && (base > 0 || type !== "full") ? 1 + Math.floor((mod - t) / 4) : 0;
    const manual = data.slotMax?.[tradition]?.[t];
    const max = Number.isFinite(manual) && manual !== null ? manual : base + (base > 0 ? bonus : 0);
    const used = data.slots?.[tradition]?.[t] ?? 0;
    rows.push({ tier: t, max, used, left: Math.max(0, max - used), auto: !(Number.isFinite(manual) && manual !== null) });
  }
  return rows;
}

export function staveLimit(actor, data = getData(actor)) {
  const total = slotTable(actor, "runic", data).filter((r) => r.tier > 0).reduce((a, r) => a + r.max, 0);
  return total + abilityMod(actor, "int");
}

/** Class skills from the actor's PF1e classes and background. */
export function autoClassSkills(actor, data = getData(actor)) {
  const set = new Set(SKILLS.filter((s) => s.alwaysClass).map((s) => s.id));
  const levels = classLevels(actor);
  const keys = Object.keys(levels);
  if (data.classOverride && CLASSES[data.classOverride]) keys.push(data.classOverride);
  for (const key of keys) {
    for (const s of CLASSES[key].skills) set.add(s);
    if (key === "skald") set.add(data.ordained ? "rites" : "namesight");
  }
  const bg = BACKGROUNDS[data.background];
  if (bg) for (const s of bg.skills) set.add(s);
  return set;
}

/** Wound penalties that touch the module's own rolls. */
export function woundEffects(data) {
  const has = (id) => data.wounds.some((w) => w.id === id);
  return {
    concentration: has(1) ? -2 : 0,
    intChecks: has(5) ? -2 : 0,
    perception: has(7) ? -2 : 0,
    blowToHead: has(5),
    bleeding: has(6),
    scars: data.wounds.filter((w) => w.id === 8).length,
  };
}

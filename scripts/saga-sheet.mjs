import { MODULE_ID, SKILL_GROUPS, BACKGROUNDS, ERAS, TECH_TIERS, COURAGE, WIT, ALIGNMENTS, ALIGNMENT_BLURBS, GLORY_MAX, WOUNDS, TRADITIONS, STRAIN_STAGES, PRIESTHOODS, CLASSES, ABILITIES } from "./config.mjs";
import { EFFECT_RUNES, TARGET_RUNES, TRIGGER_RUNES, MODIFIER_RUNES, RARE_RUNES, NAMES, VISUALIZATIONS, FORMS, GODS, SAMPLE_RECIPES } from "./data.mjs";
import { getData, setData, traditionsOf, casterLevel, casterType, slotTable, staveLimit, strainStage, characterLevel, abilityMod, classLevels } from "./actor-data.mjs";
import * as A from "./actions.mjs";
import * as M from "./magic.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;

/** True when PF1e's skill setting uses this module's skill compendium: the PF1e sheet then shows the saga skills. */
export function pf1UsesSagaSkills() {
  try { return !!game.settings.get("pf1", "skills")?.packs?.includes(`${MODULE_ID}.aod-skills`); }
  catch { return false; }
}

export class SagaSheet extends HandlebarsApplicationMixin(ApplicationV2) {
  static #instances = new Map();

  static open(actor) {
    if (!actor) return ui.notifications.warn("No character selected.");
    let app = this.#instances.get(actor.uuid);
    if (!app) { app = new this({ actor }); this.#instances.set(actor.uuid, app); }
    app.render({ force: true });
    return app;
  }

  constructor(options = {}) {
    super(options);
    this.actor = options.actor;
    this.tab = "saga";
    this._hookId = Hooks.on("updateActor", (a) => { if (a.uuid === this.actor.uuid && this.rendered) this.render(); });
    this._hookItems = ["createItem", "deleteItem", "updateItem"].map((h) => [h, Hooks.on(h, (i) => {
      if (i.parent?.uuid === this.actor.uuid && this.rendered) this.render();
    })]);
  }

  static DEFAULT_OPTIONS = {
    classes: ["aod", "aod-saga-sheet"],
    tag: "div",
    window: { title: "Saga sheet", icon: "fa-solid fa-book-skull", resizable: true },
    position: { width: 760, height: 820 },
    actions: {
      aodTab: SagaSheet.#onTab,
      run: SagaSheet.#onRunSafe,
    },
  };

  static PARTS = {
    body: { template: `modules/${MODULE_ID}/templates/saga-sheet.hbs`, scrollable: [".aod-tab-body"] },
  };

  get title() { return `Saga — ${this.actor.name}`; }

  async close(options) {
    Hooks.off("updateActor", this._hookId);
    for (const [h, id] of this._hookItems) Hooks.off(h, id);
    SagaSheet.#instances.delete(this.actor.uuid);
    return super.close(options);
  }

  async _prepareContext() {
    const actor = this.actor;
    const data = getData(actor);
    const isGM = game.user.isGM;
    const level = characterLevel(actor);
    const trad = traditionsOf(actor, data);
    const levels = classLevels(actor);
    const classNames = Object.entries(levels).map(([k, l]) => `${CLASSES[k].label} ${l}`).join(", ");

    // Saga tab
    const glory = Array.from({ length: GLORY_MAX }, (_, i) => ({ n: i + 1, on: i < data.glory }));
    const align = ALIGNMENTS.map((row, c) => row.map((beast, w) => ({ beast, c, w, on: data.alignment.courage === c && data.alignment.wit === w,
      label: `${COURAGE[c]} ${WIT[w]}`, blurb: ALIGNMENT_BLURBS[beast] })));
    const marks = data.alignment.marks;
    const markText = (axis, a, b) => marks[axis] === 0 ? "no marks" : `${Math.abs(marks[axis])} toward ${marks[axis] < 0 ? a : b}`;
    const wounds = data.wounds.map((w) => ({ ...WOUNDS.find((x) => x.id === w.id), uid: w.uid }));
    const bgOpts = Object.entries(BACKGROUNDS).filter(([, b]) => b.era === data.era).map(([id, b]) => ({ id, label: b.label, sel: id === data.background }));

    // Skills
    const rows = A.skillRows(actor, data);
    const groups = Object.entries({ ...SKILL_GROUPS, custom: "Other skills" }).map(([id, label]) => ({ id, label, rows: rows.filter((r) => r.group === id) }))
      .filter((g) => g.rows.length || g.id === "custom");
    const ranksUsed = rows.reduce((a, r) => a + r.ranks, 0);

    // Magic
    const slots = {};
    for (const t of Object.keys(TRADITIONS)) if (trad[t]) slots[t] = slotTable(actor, t, data);
    const cl = Object.fromEntries(Object.keys(TRADITIONS).map((t) => [t, { value: casterLevel(actor, t, data), override: data.cl[t], type: casterType(actor, t, data) }]));

    // runic
    const known = new Set(data.runesKnown);
    const runeGroup = (list) => list.map((r) => ({ ...r, known: r.root || known.has(r.id) }));
    const builder = data.builder ?? { tier: 1, runes: [] };
    const check = M.validateStave(builder.tier, builder.runes, { freeMods: data.freeModFeats });
    const builderRunes = builder.runes.map((r, i) => ({ ...r, i, def: M.runeById(r.id) }));
    const usable = (list) => list.filter((r) => r.root || known.has(r.id) || !game.settings.get(MODULE_ID, "onlyKnownRunes"));
    const rareKnown = RARE_RUNES.filter((r) => known.has(r.id) || !game.settings.get(MODULE_ID, "onlyKnownRunes"));
    const runic = {
      effects: runeGroup(EFFECT_RUNES), targets: runeGroup(TARGET_RUNES), triggers: runeGroup(TRIGGER_RUNES), modifiers: runeGroup(MODIFIER_RUNES), rare: runeGroup(RARE_RUNES),
      knownCount: data.runesKnown.length, knownTarget: 6 + abilityMod(actor, "int") + 2 * Math.max(0, casterLevel(actor, "runic", data) - 1),
      pick: {
        effect: [...usable(EFFECT_RUNES), ...rareKnown.filter((r) => r.type === "effect")],
        target: [...usable(TARGET_RUNES), ...rareKnown.filter((r) => r.type === "target")],
        trigger: [...usable(TRIGGER_RUNES), ...rareKnown.filter((r) => r.type === "trigger")],
        modifier: [...usable(MODIFIER_RUNES), ...rareKnown.filter((r) => r.type === "modifier")],
      },
      builder, builderRunes, check, preview: builder.runes.length ? M.describeStave(builder.tier, builder.runes) : "",
      inscriptionDC: 15 + 2 * builder.tier + 2 * check.merk,
      recipes: data.recipes.map((r) => ({ ...r, text: M.recipeText(r.runes) })),
      staves: data.staves.map((s) => ({ ...s, text: M.recipeText(s.runes), showBug: isGM && s.bug })),
      staveLimit: staveLimit(actor, data), samples: SAMPLE_RECIPES,
      freeMods: ["longer", "wider", "stronger"].map((id) => ({ id, label: M.runeById(id)?.name, on: data.freeModFeats.includes(id) })),
      tiers: Array.from({ length: 10 }, (_, i) => ({ t: i, sel: i === builder.tier })),
    };

    // name
    const namesKnown = new Set(data.namesKnown);
    const formsKnown = new Set(data.formsKnown);
    const stage = strainStage(data.strain);
    const matrixNames = NAMES.filter((n) => namesKnown.has(n.id));
    const matrix = VISUALIZATIONS.map((v) => ({
      vis: v,
      cells: matrixNames.map((n) => {
        const fs = FORMS.filter((f) => f.name === n.name && f.vis === v.name);
        if (fs.some((f) => f.closed)) return { closed: true };
        return { name: n, forms: fs.map((f) => ({ ...f, known: formsKnown.has(f.id) })), lost: data.lostNames.includes(n.id) };
      }),
    }));
    const name = {
      strain: data.strain, stage, stages: STRAIN_STAGES.map((s) => ({ ...s, on: s.id === stage.id })),
      surgeChance: Math.min(100, data.strain * 5),
      names: NAMES.map((n) => ({ ...n, known: namesKnown.has(n.id), lost: data.lostNames.includes(n.id) })),
      namesTarget: 2 + [4, 8, 12, 16, 20].filter((l) => casterLevel(actor, "name", data) >= l).length,
      matrixNames, matrix,
      known: FORMS.filter((f) => formsKnown.has(f.id)).sort((a, b) => a.tier - b.tier || a.form.localeCompare(b.form))
        .map((f) => ({ ...f, dc: 10 + f.tier + abilityMod(actor, "wis") })),
    };

    // divine
    const patron = M.godById(data.patron);
    const divine = {
      gods: GODS.map((g) => ({ ...g, sel: g.id === data.patron, pLabel: PRIESTHOODS[g.priesthood].label })),
      patron, priesthood: patron ? PRIESTHOODS[patron.priesthood] : null,
      favor: data.favor, favorPips: Array.from({ length: 11 }, (_, i) => ({ v: i - 5, on: i - 5 === data.favor, neg: i - 5 < 0, zero: i === 5 })),
      signOn: data.favor >= 3, greatOn: data.favor >= 5, silent: data.favor <= -5,
      ordained: data.ordained, freePetitionUsed: data.freePetitionUsed,
    };

    return {
      actor, data, isGM, level, classNames, trad, tab: this.tab,
      tabs: [
        { id: "saga", label: "Saga", icon: "fa-solid fa-crown" },
        { id: "skills", label: "Skills", icon: "fa-solid fa-list-check", hide: pf1UsesSagaSkills() },
        { id: "runic", label: "Runes", icon: "fa-solid fa-staff-snake", hide: !trad.runic },
        { id: "name", label: "Names", icon: "fa-solid fa-wind", hide: !trad.name },
        { id: "divine", label: "Gods", icon: "fa-solid fa-hands-praying", hide: !trad.divine },
        { id: "setup", label: "Setup", icon: "fa-solid fa-gear" },
      ].map((t) => ({ ...t, active: t.id === this.tab })),
      glory, gloryMax: GLORY_MAX, align, marks: { courage: markText("courage", "Bold", "Wary"), wit: markText("wit", "Cunning", "Forthright") },
      alignName: A.alignmentName(data.alignment), courage: COURAGE[data.alignment.courage], wit: WIT[data.alignment.wit],
      wounds, woundList: WOUNDS, boasts: data.boasts.filter((b) => b.state === "open"), pastBoasts: data.boasts.filter((b) => b.state !== "open").slice(-5),
      eras: Object.entries(ERAS).map(([id, label]) => ({ id, label, sel: id === data.era })), bgOpts,
      bg: BACKGROUNDS[data.background], tech: TECH_TIERS[game.settings.get(MODULE_ID, "techTier")] ?? TECH_TIERS[0],
      groups, ranksUsed, abilities: Object.entries(ABILITIES).map(([id, label]) => ({ id, label })),
      slots, cl, runic, name, divine,
      traditionList: Object.entries(TRADITIONS).map(([id, t]) => ({ id, label: t.label, on: data.traditions[id], auto: trad[id] && !data.traditions[id],
        cl: data.cl[id] ?? "", type: data.casterType[id] ?? "", })),
      classOpts: Object.entries(CLASSES).map(([id, c]) => ({ id, label: c.label, sel: id === data.classOverride })),
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const el = this.element;
    // Generic flag binding: <input data-path="glory" data-dtype="Number">
    for (const input of el.querySelectorAll("[data-path]")) {
      input.addEventListener("change", async (ev) => {
        const t = ev.currentTarget;
        let v = t.type === "checkbox" ? t.checked : t.value;
        const dtype = t.dataset.dtype;
        if (dtype === "Number") v = v === "" ? null : Number(v);
        await setData(this.actor, { [t.dataset.path]: v });
      });
    }
    // Custom skill rows live in an array, so they are edited whole.
    for (const input of el.querySelectorAll("[data-custom]")) {
      input.addEventListener("change", async (ev) => {
        const t = ev.currentTarget;
        const data = getData(this.actor);
        const v = t.type === "checkbox" ? t.checked : t.value;
        const customSkills = data.customSkills.map((s) => s.id === t.dataset.custom ? { ...s, [t.dataset.field]: v } : s);
        await setData(this.actor, { customSkills });
      });
    }
  }

  static #onTab(event, target) {
    this.tab = target.dataset.tab;
    this.render();
  }

  /** Wraps every button so a failure shows up as a notification, not a dead click. */
  static async #onRunSafe(event, target) {
    try { return await SagaSheet.#onRun.call(this, event, target); }
    catch (err) {
      console.error(`${MODULE_ID} | Saga sheet action "${target?.dataset?.op}" failed`, err);
      ui.notifications.error(`Agents of Dawn: "${target?.dataset?.op}" failed: ${err.message}`);
    }
  }

  /** All buttons use data-action="run" data-op="…" plus optional data-* arguments. */
  static async #onRun(event, target) {
    const op = target.dataset.op;
    const actor = this.actor;
    const d = target.dataset;
    const data = getData(actor);
    switch (op) {
      // saga
      case "glory-set": return setData(actor, { glory: Number(d.n) === data.glory ? Number(d.n) - 1 : Number(d.n) });
      case "glory-spend": return A.spendGloryMenu(actor);
      case "glory-earn": return A.earnGloryMenu(actor);
      case "boast-add": return A.addBoast(actor);
      case "boast-done": return A.resolveBoast(actor, d.id, true);
      case "boast-broken": return A.resolveBoast(actor, d.id, false);
      case "wound-roll": return A.rollWound(actor);
      case "wound-add": { const sel = this.element.querySelector("[name=woundPick]"); return A.addWound(actor, sel.value); }
      case "wound-heal": return A.healWound(actor, d.uid);
      case "align-set": return setData(actor, { "alignment.courage": Number(d.c), "alignment.wit": Number(d.w) });
      case "drift": return A.driftMark(actor, d.axis, Number(d.dir));
      // skills
      case "skill-roll": return A.rollSkill(actor, d.id, { fast: event.shiftKey });
      case "skill-class": {
        const row = A.skillRows(actor, data).find((r) => r.id === d.id);
        return setData(actor, { [`skills.${d.id}.classSkill`]: !row.isClass });
      }
      case "skills-auto": return A.applyClassSkills(actor);
      case "skill-custom-add": {
        const id = `custom${foundry.utils.randomID(6)}`;
        return setData(actor, { customSkills: [...data.customSkills, { id, label: "New skill", ability: "int", trained: false, acp: false }] });
      }
      case "skill-custom-del": return setData(actor, { customSkills: data.customSkills.filter((s) => s.id !== d.id) });
      // magic shared
      case "rest": return M.rest(actor);
      case "concentration": return M.concentration(actor, d.trad);
      case "counter": return M.counterspell(actor, d.trad);
      case "slot-use": {
        const cur = data.slots?.[d.trad]?.[d.tier] ?? 0;
        const max = slotTable(actor, d.trad, data).find((r) => r.tier === Number(d.tier))?.max ?? 0;
        return setData(actor, { [`slots.${d.trad}.${d.tier}`]: event.button === 2 || event.shiftKey ? Math.max(0, cur - 1) : Math.min(max, cur + 1) });
      }
      // runic
      case "rune-know": {
        const set = new Set(data.runesKnown); set.has(d.id) ? set.delete(d.id) : set.add(d.id);
        return setData(actor, { runesKnown: [...set] });
      }
      case "free-mod": {
        const set = new Set(data.freeModFeats); set.has(d.id) ? set.delete(d.id) : set.add(d.id);
        return setData(actor, { freeModFeats: [...set] });
      }
      case "builder-tier": return setData(actor, { "builder.tier": Number(this.element.querySelector("[name=builderTier]").value) });
      case "builder-add": {
        const sel = this.element.querySelector(`[name=pick-${d.type}]`);
        if (!sel?.value) return;
        return setData(actor, { "builder.runes": [...data.builder.runes, { id: sel.value, merk: false }] });
      }
      case "builder-del": return setData(actor, { "builder.runes": data.builder.runes.filter((_, i) => i !== Number(d.i)) });
      case "builder-merk": return setData(actor, { "builder.runes": data.builder.runes.map((r, i) => i === Number(d.i) ? { ...r, merk: !r.merk } : r) });
      case "builder-clear": return setData(actor, { "builder.runes": [] });
      case "recipe-save": {
        const check = M.validateStave(data.builder.tier, data.builder.runes, { freeMods: data.freeModFeats });
        if (!check.ok) return ui.notifications.error(check.errors.join(" "));
        const nm = this.element.querySelector("[name=recipeName]")?.value || M.recipeText(data.builder.runes);
        return setData(actor, { recipes: [...data.recipes, { id: foundry.utils.randomID(), name: nm, tier: data.builder.tier, runes: data.builder.runes, tested: false }] });
      }
      case "recipe-test": return setData(actor, { recipes: data.recipes.map((r) => r.id === d.id ? { ...r, tested: !r.tested } : r) });
      case "recipe-load": { const r = data.recipes.find((x) => x.id === d.id); return setData(actor, { builder: { tier: r.tier, runes: r.runes } }); }
      case "recipe-del": return setData(actor, { recipes: data.recipes.filter((r) => r.id !== d.id) });
      case "recipe-carve": {
        const r = data.recipes.find((x) => x.id === d.id);
        if (!r.tested) return ui.notifications.warn("Test this recipe first (a day of downtime), or field-carve it with an Inscription check.");
        return M.carveStave(actor, { tier: r.tier, runes: r.runes, name: r.name });
      }
      case "field-carve": {
        const nm = this.element.querySelector("[name=recipeName]")?.value;
        return M.carveStave(actor, { tier: data.builder.tier, runes: data.builder.runes, name: nm, field: true });
      }
      case "stave-fire": return M.fireStave(actor, d.id, { keep: event.shiftKey });
      case "stave-drop": return setData(actor, { staves: data.staves.filter((s) => s.id !== d.id) });
      // name
      case "name-know": {
        const set = new Set(data.namesKnown); set.has(d.id) ? set.delete(d.id) : set.add(d.id);
        return setData(actor, { namesKnown: [...set] });
      }
      case "form-know": {
        const set = new Set(data.formsKnown); set.has(d.id) ? set.delete(d.id) : set.add(d.id);
        return setData(actor, { formsKnown: [...set] });
      }
      case "form-cast": return M.castName(actor, { formId: d.id });
      case "improvise": return M.castName(actor, { nameId: d.name, visId: d.vis });
      case "strain-add": {
        const next = Math.max(0, data.strain + Number(d.n));
        await setData(actor, { strain: next });
        return M.syncStrainCondition(actor, next, data.strain);
      }
      case "meditate": return M.meditate(actor);
      case "delirium": return M.deliriumSave(actor);
      // divine
      case "favor": return M.changeFavor(actor, Number(d.n), d.reason);
      case "petition": return M.petition(actor);
      case "free-petition-reset": return setData(actor, { freePetitionUsed: false });
    }
  }
}

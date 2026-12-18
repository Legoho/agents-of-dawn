/**
 * Agents of Dawn for Pathfinder 1e (Foundry VTT v14, PF1e 12.x)
 * Adds Glory, Strain, Favor, Wounds, temperament alignment, the saga skill list,
 * degrees of success and the three magic traditions on a separate "Saga sheet".
 */
import { MODULE_ID, TECH_TIERS, PF1_LANGUAGES, PF1_SUBTYPES, SKILL_PACK } from "./config.mjs";
import { SagaSheet } from "./saga-sheet.mjs";
import { onPreCreateChatMessage, onRenderChatMessage } from "./chat.mjs";
import { getData, setData, hp, woundEffects, strainStage } from "./actor-data.mjs";
import * as A from "./actions.mjs";
import * as M from "./magic.mjs";
import { rollCheck, degreeOf, postCard } from "./rolls.mjs";
import { GODS, NAMES, FORMS } from "./data.mjs";

function selectedActor() {
  return canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character ?? null;
}

Hooks.once("init", () => {
  console.log(`${MODULE_ID} | Agents of Dawn initialising`);

  const reg = (key, cfg) => game.settings.register(MODULE_ID, key, cfg);
  reg("activeDC", { scope: "world", config: false, type: new foundry.data.fields.NumberField({ nullable: true, initial: null }), default: null });
  reg("techTier", { name: "Local Technology tier", hint: "The tier of the region the party is in (Dawn always leads).",
    scope: "world", config: true, type: Number, default: 0, choices: Object.fromEntries(TECH_TIERS.map((t, i) => [i, t])) });
  reg("degreesOnAllRolls", { name: "Degrees of success on every d20 roll", hint: "Adds a Degree of success button (and the result, once a DC is set) to PF1e's own roll cards.",
    scope: "world", config: true, type: Boolean, default: true });
  reg("strainConditions", { name: "Apply Strain sickness conditions", hint: "Fever sets PF1e's fatigued condition, high fever and delirium set exhausted.",
    scope: "world", config: true, type: Boolean, default: true });
  reg("hideBugs", { name: "Hide Bugs from players", hint: "A field-carved stave with a Bug looks fine to its carver; the GM gets a whisper.",
    scope: "world", config: true, type: Boolean, default: true });
  reg("acpOnInscription", { name: "Armour check penalty on Inscription", hint: "Combat doc: mail gloves hamper field carving.",
    scope: "world", config: true, type: Boolean, default: true });
  reg("onlyKnownRunes", { name: "Rune builder offers only known runes", scope: "world", config: true, type: Boolean, default: false });
  reg("woundPrompt", { name: "Prompt for a Wound below 0 HP", hint: "Posts a Roll a Wound button when a character drops below 0 HP.",
    scope: "world", config: true, type: Boolean, default: true });
  reg("turnReminders", { name: "Start-of-turn reminders", hint: "Delirium saves and Deep bleeding at the start of a combatant's turn.",
    scope: "world", config: true, type: Boolean, default: true });

  game.keybindings.register(MODULE_ID, "openSaga", {
    name: "Open Saga sheet", hint: "For the selected token, or your character.",
    editable: [{ key: "KeyG", modifiers: ["Shift"] }],
    onDown: () => { SagaSheet.open(selectedActor()); return true; },
  });

  // PF1e: the saga skill list as a skill preset (PF1e settings → Skills), plus the races' languages and subtypes.
  const cfg = globalThis.pf1?.config;
  if (cfg) {
    if (cfg.skillPresets) cfg.skillPresets.agentsOfDawn = { label: "Agents of Dawn (saga skills)", packs: [SKILL_PACK] };
    if (cfg.languages) Object.assign(cfg.languages, PF1_LANGUAGES);
    if (cfg.creatureSubtypes) Object.assign(cfg.creatureSubtypes, PF1_SUBTYPES);
  }

  Handlebars.registerHelper("aodEq", (a, b) => a === b);
  Handlebars.registerHelper("aodOr", (...args) => args.slice(0, -1).some(Boolean));
  Handlebars.registerHelper("aodGt", (a, b) => Number(a) > Number(b));
});

Hooks.once("ready", () => {
  const api = {
    openSaga: (actor) => SagaSheet.open(actor ?? selectedActor()),
    SagaSheet, getData, setData,
    rollWound: (actor) => A.rollWound(actor ?? selectedActor()),
    newSession: A.newSession,
    promptActiveDC: A.promptActiveDC,
    promptCheck: (actor) => A.promptCheck(actor ?? selectedActor()),
    rollSkill: (actor, id, opts) => A.rollSkill(actor, id, opts),
    castName: M.castName, petition: M.petition, carveStave: M.carveStave, fireStave: M.fireStave,
    changeFavor: M.changeFavor, changeGlory: A.changeGlory,
    rollCheck, degreeOf, data: { GODS, NAMES, FORMS },
  };
  game.agentsOfDawn = api;
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = api;
  if (game.system.id !== "pf1") ui.notifications.warn("Agents of Dawn is built for the Pathfinder 1e system; some numbers will read as 0.");
});

/* ---------------------------------------------------------------- Opening the Saga sheet */
// A header button on every actor sheet (AppV2, which PF1e 12 uses throughout).
Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
  const actor = app.document ?? app.actor;
  if (!(actor instanceof Actor) || !actor.isOwner) return;
  if (app instanceof SagaSheet) return;
  if (controls.some((c) => c.action === "aodSaga")) return;
  controls.unshift({ icon: "fa-solid fa-book-skull", label: "Saga sheet", action: "aodSaga",
    onClick: () => SagaSheet.open(actor) });
});

// And in the Actors sidebar context menu.
Hooks.on("getActorContextOptions", (app, options) => {
  options.push({
    label: "Saga sheet", icon: '<i class="fa-solid fa-book-skull"></i>',
    visible: (li) => !!game.actors.get(li.dataset.entryId)?.isOwner,
    onClick: (event, li) => SagaSheet.open(game.actors.get(li.dataset.entryId)),
  });
});

/* ---------------------------------------------------------------- Chat */
Hooks.on("preCreateChatMessage", onPreCreateChatMessage);
Hooks.on("renderChatMessageHTML", onRenderChatMessage);

Hooks.on("chatMessage", (log, text) => {
  const m = text.trim().match(/^\/(dc|aod)\b\s*(.*)$/i);
  if (!m) return;
  const cmd = m[1].toLowerCase(), arg = m[2].trim();
  if (cmd === "dc") {
    if (!game.user.isGM) { ui.notifications.warn("Only the GM sets the active DC."); return false; }
    const dc = arg === "" || arg === "off" ? null : Number(arg);
    game.settings.set(MODULE_ID, "activeDC", Number.isFinite(dc) ? dc : null);
    ui.notifications.info(Number.isFinite(dc) ? `Active DC ${dc}: new d20 rolls are read against it.` : "Active DC cleared.");
    return false;
  }
  if (cmd === "aod") {
    if (arg === "session") A.newSession();
    else if (arg === "wound") A.rollWound();
    else if (arg === "check") A.promptCheck();
    else SagaSheet.open(selectedActor());
    return false;
  }
});

/* ---------------------------------------------------------------- Wounds below 0 HP */
Hooks.on("updateActor", (actor, changes, options, userId) => {
  if (userId !== game.user.id || !game.settings.get(MODULE_ID, "woundPrompt")) return;
  const newHP = foundry.utils.getProperty(changes, "system.attributes.hp.value");
  if (newHP === undefined || newHP >= 0) return;
  if ((options?.aodOldHP ?? 0) < 0) return;
  postCard({ actor, title: `${actor.name} falls below 0 HP`, icon: "fa-solid fa-skull",
    body: `<p>A serious hit leaves a <strong>Wound</strong>. Stand fast (2 Glory) must be spent before falling; stabilising costs 1 Glory and can be done while unconscious.</p>
      <div class="aod-card-buttons"><button type="button" data-aod-action="roll-wound"><i class="fa-solid fa-droplet"></i> Roll a Wound</button></div>`,
    flags: { actorUuid: actor.uuid } });
});
Hooks.on("preUpdateActor", (actor, changes, options) => {
  if (foundry.utils.hasProperty(changes, "system.attributes.hp.value")) options.aodOldHP = hp(actor).value;
});

/* ---------------------------------------------------------------- Combat reminders */
Hooks.on("combatTurnChange", (combat) => {
  if (!game.users.activeGM?.isSelf || !game.settings.get(MODULE_ID, "turnReminders")) return;
  const actor = combat.combatant?.actor;
  if (!actor) return;
  const data = getData(actor);
  const w = woundEffects(data);
  const lines = [];
  if (strainStage(data.strain).id === "delirium") lines.push(`<p><strong>Delirium</strong> (Strain ${data.strain}): Will save DC ${10 + data.strain} or act confused for 1 round.</p>
    <div class="aod-card-buttons"><button type="button" data-aod-action="delirium">Roll the Will save</button></div>`);
  if (w.bleeding) lines.push("<p><strong>Deep bleeding:</strong> 1 damage now, until treated (DC 15 Healing).</p>");
  if (lines.length) postCard({ actor, title: `${actor.name}'s turn`, icon: "fa-solid fa-hourglass-start", body: lines.join(""), flags: { actorUuid: actor.uuid } });
});

Hooks.on("combatStart", async (combat) => {
  if (!game.users.activeGM?.isSelf) return;
  for (const c of combat.combatants) {
    const actor = c.actor; if (!actor) continue;
    const data = getData(actor);
    if (woundEffects(data).blowToHead && (data.namesKnown.length || data.strain)) {
      await setData(actor, { strain: data.strain + 1 });
      await M.syncStrainCondition(actor, data.strain + 1, data.strain);
      await postCard({ actor, title: "Blow to the head", icon: "fa-solid fa-head-side-cough", body: `<p>+1 Strain at the start of the fight (now ${data.strain + 1}).</p>` });
    }
  }
});

// Extra card buttons that need main-level imports
Hooks.on("renderChatMessageHTML", (message, html) => {
  const f = message.flags?.[MODULE_ID] ?? {};
  for (const btn of html.querySelectorAll("[data-aod-action=roll-wound], [data-aod-action=delirium]")) {
    btn.addEventListener("click", () => {
      const actor = f.actorUuid ? fromUuidSync(f.actorUuid) : ChatMessage.getSpeakerActor(message.speaker);
      if (!actor?.isOwner) return ui.notifications.warn("You don't own this character.");
      if (btn.dataset.aodAction === "roll-wound") A.rollWound(actor);
      else M.deliriumSave(actor);
    });
  }
});

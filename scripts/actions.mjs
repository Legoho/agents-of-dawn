import { MODULE_ID, SKILLS, KIT_MODIFIERS, GLORY_MAX, GLORY_SPEND, GLORY_EARN, WOUNDS, COURAGE, WIT, ALIGNMENTS, CLASSES } from "./config.mjs";
import { getData, setData, abilityMod, armorCheckPenalty, strainStage, woundEffects, autoClassSkills, classLevels } from "./actor-data.mjs";
import { rollCheck, postCard, esc, degreeBox } from "./rolls.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formData = (form) => new foundry.applications.ux.FormDataExtended(form).object;

/* ================================================================ Skills */
export function skillDef(actor, skillId, data = getData(actor)) {
  const base = SKILLS.find((s) => s.id === skillId);
  if (base) return base;
  const c = data.customSkills.find((s) => s.id === skillId);
  return c ? { id: c.id, label: c.label, ability: c.ability, group: "custom", trained: c.trained, acp: c.acp, custom: true } : null;
}

export function skillRows(actor, data = getData(actor)) {
  const classSet = autoClassSkills(actor, data);
  const stage = strainStage(data.strain);
  const wounds = woundEffects(data);
  const acp = armorCheckPenalty(actor);
  const all = [...SKILLS, ...data.customSkills.map((c) => ({ ...c, group: "custom", custom: true }))];
  return all.map((s) => {
    const st = data.skills[s.id] ?? {};
    const ability = st.ability || s.ability;
    const ranks = Number(st.ranks) || 0;
    const isClass = st.classSkill ?? classSet.has(s.id);
    const misc = Number(st.misc) || 0;
    const mod = abilityMod(actor, ability);
    let penalty = 0;
    if (s.acp) penalty -= acp;
    if (ability === "wis") penalty += stage.wisSkill;
    penalty += stage.allSkill;
    if (ability === "int") penalty += wounds.intChecks;
    if (s.id === "perception") penalty += wounds.perception;
    if (data.era === "earthborn" && data.firstMonth && ["loreLaw", "loreSagas"].includes(s.id)) penalty -= 2;
    const total = ranks + mod + (isClass && ranks > 0 ? 3 : 0) + misc + penalty;
    return { ...s, ability, ranks, isClass, misc, mod, penalty, total, specialty: st.specialty ?? "",
      untrained: s.trained && ranks === 0, autoClass: classSet.has(s.id), classOverridden: st.classSkill !== undefined };
  });
}

export async function rollSkill(actor, skillId, { fast = false } = {}) {
  const data = getData(actor);
  const row = skillRows(actor, data).find((r) => r.id === skillId);
  if (!row) return;
  if (row.untrained) return ui.notifications.warn(`${row.label} is trained only: it can't be attempted with 0 ranks.`);
  let dc = null, bonus = 0, kit = 0, kitLabel = "";
  if (!fast) {
    const kitField = row.modern ? `<label>Kit <select name="kit">${KIT_MODIFIERS.map((k) => `<option value="${k.id}" ${k.id === "proper" ? "selected" : ""}>${k.label}</option>`).join("")}</select></label>` : "";
    const res = await DialogV2().prompt({
      window: { title: `${row.label} check` },
      content: `<div class="aod-dialog"><label>DC <input type="number" name="dc" placeholder="none" autofocus></label>
        <label>Situational bonus <input type="number" name="bonus" value="0"></label>${kitField}</div>`,
      ok: { label: "Roll", callback: (e, b) => formData(b.form) }, rejectClose: false,
    });
    if (!res) return;
    dc = res.dc === "" || res.dc === null || res.dc === undefined ? null : Number(res.dc);
    bonus = Number(res.bonus) || 0;
    if (row.modern) { const k = KIT_MODIFIERS.find((x) => x.id === res.kit); kit = k?.mod ?? 0; kitLabel = k?.label ?? ""; }
  }
  const label = row.specialty ? `${row.label} (${row.specialty})` : row.label;
  const parts = [["Ranks", row.ranks], [row.ability.toUpperCase(), row.mod], ["Class skill", row.isClass && row.ranks > 0 ? 3 : 0],
    ["Misc", row.misc], ["Penalties", row.penalty], ["Kit", kit], ["Situational", bonus]];
  return rollCheck({ actor, title: label, subtitle: "Skill check", parts, dc: Number.isFinite(dc) ? dc : null, kind: "skill",
    extraHTML: kitLabel ? `<p class="aod-note">${esc(kitLabel)}</p>` : "" });
}

export async function applyClassSkills(actor) {
  const data = getData(actor);
  const set = autoClassSkills(actor, data);
  const skills = foundry.utils.deepClone(data.skills);
  for (const s of SKILLS) { if (skills[s.id]) delete skills[s.id].classSkill; }
  await setData(actor, { skills });
  ui.notifications.info(`Class skills set from ${Object.keys(classLevels(actor)).map((k) => CLASSES[k].label).join(", ") || "no class found"}${data.background ? " and background" : ""}: ${set.size} skills.`);
}

/* ================================================================ Glory */
export async function changeGlory(actor, delta, reason = "") {
  const data = getData(actor);
  const next = Math.max(0, Math.min(GLORY_MAX, data.glory + delta));
  await setData(actor, { glory: next });
  return { before: data.glory, after: next };
}

export async function spendGloryMenu(actor) {
  const data = getData(actor);
  const opts = GLORY_SPEND.map((s) => `<label class="aod-radio"><input type="radio" name="spend" value="${s.id}" ${s.cost > data.glory ? "disabled" : ""}>
    <strong>${s.cost}</strong> — ${s.label} <span class="aod-small">(${s.action})</span></label>`).join("");
  const res = await DialogV2().prompt({
    window: { title: `Spend Glory (${data.glory} left)` }, position: { width: 480 },
    content: `<div class="aod-dialog">${opts}<p class="aod-note">Glory can't be spent on Surge, Inscription or Petition rolls.</p></div>`,
    ok: { label: "Spend", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res?.spend) return;
  const s = GLORY_SPEND.find((x) => x.id === res.spend);
  if (s.cost > data.glory) return ui.notifications.warn("Not enough Glory.");
  const { after } = await changeGlory(actor, -s.cost);
  await postCard({ actor, title: "Glory spent", icon: "fa-solid fa-crown",
    body: `<p><strong>${esc(s.label)}</strong> (${s.cost} Glory, ${s.action.toLowerCase()} action). Glory left: ${after}.</p>` });
}

export async function earnGloryMenu(actor) {
  const opts = GLORY_EARN.map((s) => `<label class="aod-radio"><input type="radio" name="earn" value="${s.id}"> <strong>+${s.value}</strong> — ${s.label}</label>`).join("");
  const res = await DialogV2().prompt({
    window: { title: "Earn Glory" }, content: `<div class="aod-dialog">${opts}</div>`,
    ok: { label: "Earn", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res?.earn) return;
  const s = GLORY_EARN.find((x) => x.id === res.earn);
  const { after } = await changeGlory(actor, s.value);
  await postCard({ actor, title: "Glory earned", icon: "fa-solid fa-crown", body: `<p>${esc(s.label)}: +${s.value}. Glory now ${after} (max ${GLORY_MAX}).</p>` });
}

/** Reroll the d20 of a chat message for 1 Glory (attacks, maneuvers, saves). */
export async function gloryReroll(message, rollIndex = 0) {
  const f = message.flags?.[MODULE_ID] ?? {};
  const actor = (f.actorUuid && fromUuidSync(f.actorUuid)) || ChatMessage.getSpeakerActor(message.speaker);
  if (!actor) return ui.notifications.warn("No actor for this roll.");
  if (!actor.isOwner) return ui.notifications.warn("You don't own this character.");
  if (f.noGlory) return ui.notifications.warn("Glory can't be spent on Surge, Inscription or Petition rolls.");
  const data = getData(actor);
  if (data.glory < 1) return ui.notifications.warn("No Glory left.");
  const old = message.rolls[rollIndex];
  if (!old) return;
  await changeGlory(actor, -1);
  if (f.card && f.parts) {
    await rollCheck({ actor, title: `${f.title} (reroll)`, subtitle: f.subtitle, parts: f.parts, dc: f.dc, mode: f.mode, threat: f.threat, kind: "reroll" });
  } else {
    const roll = await old.reroll();
    const dc = f.dc;
    let body = `<div class="aod-roll-line"><span class="aod-total">${roll.total}</span><span class="aod-breakdown">${esc(roll.formula)}</span></div>`;
    if (Number.isFinite(dc)) {
      body += degreeBox(roll, dc, f.mode ?? "check", f.threat ?? 20).html;
    }
    await postCard({ actor, title: "Reroll for 1 Glory", icon: "fa-solid fa-crown", rolls: [roll], body, flags: { kind: "reroll", dc, mode: f.mode } });
  }
}

/* ================================================================ Boasts */
export async function addBoast(actor) {
  const res = await DialogV2().prompt({
    window: { title: "Make a boast" },
    content: `<div class="aod-dialog"><label>The boast <input type="text" name="text" placeholder="I will take the priest's staff from her hand" autofocus></label>
      <label>Sworn by a god <input type="text" name="god" placeholder="(optional)"></label></div>`,
    ok: { label: "Boast", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res?.text) return;
  const data = getData(actor);
  await setData(actor, { boasts: [...data.boasts, { id: foundry.utils.randomID(), text: res.text, god: res.god ?? "", state: "open" }] });
  await postCard({ actor, title: "A boast", icon: "fa-solid fa-bullhorn",
    body: `<blockquote class="aod-words">“${esc(res.text)}”</blockquote>${res.god ? `<p>Sworn by ${esc(res.god)}: it counts as an oath.</p>` : ""}` });
}

export async function resolveBoast(actor, id, fulfilled) {
  const data = getData(actor);
  const b = data.boasts.find((x) => x.id === id);
  if (!b) return;
  const boasts = data.boasts.map((x) => x.id === id ? { ...x, state: fulfilled ? "fulfilled" : "broken" } : x);
  let body;
  if (fulfilled) {
    const { after } = await changeGlory(actor, 2);
    body = `<p><strong>Fulfilled:</strong> “${esc(b.text)}”. +2 Glory (now ${after}), and the deed is remembered.${b.god ? ` Sworn by ${esc(b.god)}: the god may grant +1 Favor.` : ""}</p>`;
  } else {
    await setData(actor, { glory: 0 });
    body = `<p><strong>Broken:</strong> “${esc(b.text)}”. All Glory lost, and −2 on Charisma-based checks with everyone who heard it until it is made good.${b.god ? ` Sworn by ${esc(b.god)}: −1 Favor.` : ""}</p>`;
  }
  await setData(actor, { boasts });
  await postCard({ actor, title: fulfilled ? "Boast fulfilled" : "Boast broken", icon: "fa-solid fa-bullhorn", body });
}

/* ================================================================ Wounds */
export async function rollWound(actor) {
  actor ??= canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!actor) return ui.notifications.warn("Select a token first.");
  const roll = await new Roll("1d8").evaluate();
  const w = WOUNDS[roll.total - 1];
  await addWound(actor, w.id, roll);
}

export async function addWound(actor, id, roll = null) {
  const w = WOUNDS.find((x) => x.id === Number(id));
  const data = getData(actor);
  await setData(actor, { wounds: [...data.wounds, { uid: foundry.utils.randomID(), id: w.id }] });
  await postCard({ actor, title: `Wound: ${w.label}`, icon: "fa-solid fa-droplet", rolls: roll ? [roll] : [],
    body: `<p>${esc(w.effect)}</p><p class="aod-note">Heals after a week of rest, a DC 20 Healing check with a day's care, or healing of tier 3+ (Idunn's renewal at tier 2).</p>` });
}

export async function healWound(actor, uid) {
  const data = getData(actor);
  await setData(actor, { wounds: data.wounds.filter((w) => w.uid !== uid) });
}

/* ================================================================ Alignment */
export function alignmentName(al) {
  return ALIGNMENTS[al.courage]?.[al.wit] ?? "Stag";
}

/** Add a drift mark on an axis toward a side (-1 = toward Bold/Cunning, +1 = toward Wary/Forthright). */
export async function driftMark(actor, axis, dir) {
  const data = getData(actor);
  const al = foundry.utils.deepClone(data.alignment);
  const before = alignmentName(al);
  let marks = al.marks[axis] ?? 0;
  marks += dir;
  let moved = "";
  if (Math.abs(marks) >= 3) {
    const step = Math.sign(marks);
    const next = Math.max(0, Math.min(2, al[axis] + step));
    if (next !== al[axis]) { al[axis] = next; moved = `Moves one step: ${(axis === "courage" ? COURAGE : WIT)[next]}.`; }
    marks = 0;
  }
  al.marks[axis] = marks;
  await setData(actor, { alignment: al });
  const levels = classLevels(actor);
  let warn = "";
  if (moved && levels.berserker && al.courage === 2) warn = "<p class='aod-note'>A Wary Berserker keeps their features but can't take more Berserker levels until they drift back.</p>";
  const sideLabel = axis === "courage" ? (dir < 0 ? "Bold" : "Wary") : (dir < 0 ? "Cunning" : "Forthright");
  await postCard({ actor, title: "Alignment drift", icon: "fa-solid fa-compass",
    body: `<p>A mark toward <strong>${sideLabel}</strong> on ${axis === "courage" ? "Courage" : "Wit"}. Marks: ${Math.abs(marks)} toward ${marks === 0 ? "—" : marks < 0 ? (axis === "courage" ? "Bold" : "Cunning") : (axis === "courage" ? "Wary" : "Forthright")}.</p>${moved ? `<p><strong>${moved}</strong> ${before} → ${alignmentName(al)}.</p>` : ""}${warn}` });
}

/* ================================================================ GM tools */
export async function newSession() {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM can start a session.");
  const lines = [];
  for (const actor of game.actors.filter((a) => a.hasPlayerOwner && a.type === "character")) {
    const data = getData(actor);
    const scars = woundEffects(data).scars;
    const kept = data.sagaGlory ?? 0;
    const glory = Math.min(GLORY_MAX, 1 + scars + kept);
    await setData(actor, { glory, sagaGlory: 0 });
    lines.push(`<li>${esc(actor.name)}: ${glory}${scars ? ` (scar of honour +${scars})` : ""}${kept ? ` (saga +${kept})` : ""}</li>`);
  }
  await postCard({ title: "A new session", icon: "fa-solid fa-flag", body: `<p>Glory resets to 1 for every hero.</p><ul>${lines.join("")}</ul>` });
}

export async function promptActiveDC() {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM sets the active DC.");
  const cur = game.settings.get(MODULE_ID, "activeDC");
  const res = await DialogV2().prompt({
    window: { title: "Active DC" },
    content: `<div class="aod-dialog"><p>Every new d20 roll in chat is read against this DC until you clear it. Leave empty to clear.</p>
      <label>DC <input type="number" name="dc" value="${cur ?? ""}" autofocus></label></div>`,
    ok: { label: "Set", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res) return;
  const dc = res.dc === "" || res.dc === null || res.dc === undefined ? null : Number(res.dc);
  await game.settings.set(MODULE_ID, "activeDC", Number.isFinite(dc) ? dc : null);
  ui.notifications.info(Number.isFinite(dc) ? `Active DC ${dc}.` : "Active DC cleared.");
}

export async function promptCheck(actor) {
  actor ??= canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  const res = await DialogV2().prompt({
    window: { title: "Saga check" },
    content: `<div class="aod-dialog"><label>Label <input type="text" name="label" value="Check"></label>
      <label>Modifier <input type="number" name="mod" value="0"></label>
      <label>DC or AC <input type="number" name="dc" placeholder="none"></label>
      <label>Kind <select name="kind"><option value="check">Check</option><option value="save">Saving throw</option><option value="attack">Attack</option><option value="maneuver">Combat maneuver</option></select></label>
      <label>Threat range starts at <input type="number" name="threat" value="20" min="2" max="20"></label></div>`,
    ok: { label: "Roll", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res) return;
  const dc = res.dc === "" || res.dc === null || res.dc === undefined ? null : Number(res.dc);
  return rollCheck({ actor, title: res.label || "Check", parts: [["Modifier", Number(res.mod) || 0]], dc: Number.isFinite(dc) ? dc : null,
    mode: res.kind === "attack" ? "attack" : "check", threat: Number(res.threat) || 20, kind: res.kind });
}

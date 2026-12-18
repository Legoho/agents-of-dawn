import { MODULE_ID, BENCHMARKS, SURGES, BUGS, OVERSPEAK, PRIESTHOODS, PETITION_RESULTS } from "./config.mjs";
import { EFFECT_RUNES, TARGET_RUNES, TRIGGER_RUNES, MODIFIER_RUNES, RARE_RUNES, NAMES, VISUALIZATIONS, FORMS, GODS } from "./data.mjs";
import { getData, setData, abilityMod, casterLevel, hp, hasStatus, strainStage, armorCheckPenalty, woundEffects, slotTable, staveLimit } from "./actor-data.mjs";
import { postCard, rollCheck, esc, signed, buildFormula, naturalD20 } from "./rolls.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formData = (form) => new foundry.applications.ux.FormDataExtended(form).object;

/* ================================================================ shared */
export const ALL_RUNES = [...EFFECT_RUNES, ...TARGET_RUNES, ...TRIGGER_RUNES, ...MODIFIER_RUNES, ...RARE_RUNES];
export const runeById = (id) => ALL_RUNES.find((r) => r.id === id);
export const godById = (id) => GODS.find((g) => g.id === id);

async function useSlot(actor, tradition, tier) {
  if (tier <= 0) return true;
  const data = getData(actor);
  const row = slotTable(actor, tradition, data).find((r) => r.tier === tier);
  if (!row || row.max <= 0) return true; // slots not tracked for this tier
  if (row.left <= 0) {
    ui.notifications.warn(`No tier ${tier} slots left today. The slot is marked anyway.`);
  }
  await setData(actor, { [`slots.${tradition}.${tier}`]: (data.slots?.[tradition]?.[tier] ?? 0) + 1 });
  return true;
}

export async function rest(actor) {
  const data = getData(actor);
  await setData(actor, {
    strain: 0, lostNames: [], slots: { runic: {}, name: {}, divine: {} },
  });
  await syncStrainCondition(actor, 0, data.strain);
  await postCard({ actor, title: "A night's rest", icon: "fa-solid fa-bed",
    body: "<p>Slots and Boons refresh, Strain resets to 0 and lost Names return.</p>" });
}

export async function concentration(actor, tradition) {
  const data = getData(actor);
  const abl = { runic: "int", name: "wis", divine: "cha" }[tradition];
  const cl = casterLevel(actor, tradition, data);
  const wounds = woundEffects(data);
  const parts = [["CL", cl], [abl.toUpperCase(), abilityMod(actor, abl)], ["Wound", wounds.concentration]];
  if (tradition === "name") parts.push(["Strain sickness", strainStage(data.strain).conc]);
  const res = await DialogV2().prompt({
    window: { title: "Concentration check" },
    content: `<div class="aod-dialog">
      <label>Situation <select name="sit">
        <option value="">Set the DC yourself</option>
        <option value="damage">Damaged during a full-round casting: 10 + damage + tier</option>
        <option value="grappled">Casting while grappled: 10 + grappler's CMB + tier</option>
        <option value="maintain">Maintaining after damage: 10 + damage + tier</option>
        <option value="violent">Violent weather, storm at sea, galloping: 15 + tier</option></select></label>
      <label>Damage taken or grappler's CMB <input type="number" name="x" value="0"></label>
      <label>Spell tier <input type="number" name="tier" value="1" min="0" max="9"></label>
      <label>DC (if set yourself) <input type="number" name="dc" value=""></label></div>`,
    ok: { label: "Roll", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res) return;
  let dc = Number(res.dc) || null;
  const t = Number(res.tier) || 0, x = Number(res.x) || 0;
  if (res.sit === "violent") dc = 15 + t; else if (res.sit) dc = 10 + x + t;
  return rollCheck({ actor, title: "Concentration", subtitle: `${tradition} magic`, parts, dc, kind: "concentration",
    extraHTML: "<p class='aod-note'>Failing loses the spell and its slot. A field-carved stave is ruined.</p>" });
}

export async function counterspell(actor, tradition) {
  const data = getData(actor);
  const res = await DialogV2().prompt({
    window: { title: "Counter a spell" },
    content: `<div class="aod-dialog">
      <label>Enemy caster level <input type="number" name="ecl" value="1"></label>
      <label><input type="checkbox" name="cross"> The spell is of another tradition (−4)</label>
      ${tradition === "name" ? `<label><input type="checkbox" name="immediate"> Immediate action without readying (+2 more Strain)</label>` : ""}
    </div>`,
    ok: { label: "Counter", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res) return;
  const cl = casterLevel(actor, tradition, data);
  const parts = [["CL", cl], ["Other tradition", res.cross ? -4 : 0]];
  let extra = "";
  if (tradition === "name") {
    const gain = 2 + (res.immediate ? 2 : 0);
    const next = data.strain + gain;
    await setData(actor, { strain: next });
    await syncStrainCondition(actor, next, data.strain);
    extra = `<p class="aod-note">Speaking the opposing Name: Strain ${data.strain} → <strong>${next}</strong> (${strainStage(next).label}).</p>`;
  }
  return rollCheck({ actor, title: "Counterspell", subtitle: `${tradition} magic`, parts, dc: 11 + (Number(res.ecl) || 0), extraHTML: extra });
}

/* ================================================================ Name magic */
export function formsFor(nameId) {
  const n = NAMES.find((x) => x.id === nameId);
  return FORMS.filter((f) => f.name === n?.name);
}

export async function syncStrainCondition(actor, strain, before) {
  if (!game.settings.get(MODULE_ID, "strainConditions")) return;
  if (typeof actor.setCondition !== "function") return;
  const now = strainStage(strain).condition, was = strainStage(before ?? 0).condition;
  if (now === was) return;
  try {
    if (was) await actor.setCondition(was, false);
    if (now) await actor.setCondition(now, true);
  } catch (err) { console.warn(`${MODULE_ID} | could not set PF1e condition`, err); }
}

/** Cast a Name spell. `form` is a FORMS entry (known or improvised), or a Name + Visualization pair. */
export async function castName(actor, { formId = null, nameId = null, visId = null } = {}) {
  const data = getData(actor);
  let form = formId ? FORMS.find((f) => f.id === formId) : null;
  let name = form ? NAMES.find((n) => n.name === form.name) : NAMES.find((n) => n.id === nameId);
  let vis = form ? VISUALIZATIONS.find((v) => v.name === form.vis) : VISUALIZATIONS.find((v) => v.id === visId);
  if (!form && name && vis) form = FORMS.find((f) => f.name === name.name && f.vis === vis.name && !f.closed) ?? null;
  if (!name || !vis) return ui.notifications.warn("Pick a Name and a Visualization.");
  if (!form && FORMS.some((f) => f.name === name.name && f.vis === vis.name && f.closed)) form = { closed: true };
  if (form?.closed) return ui.notifications.warn(`${name.name} × ${vis.name} is a closed pairing: it cannot be cast.`);
  if (data.lostNames.includes(name.id)) return ui.notifications.warn(`${name.name} is lost to you until your next rest (Lost word Surge).`);
  const known = !!form && data.formsKnown.includes(form.id);
  const formTier = form?.tier ?? vis.minTier;
  const h = hp(actor);
  const autoCond = (h.max > 0 && h.value < h.max / 2) || hasStatus(actor, "frightened") || hasStatus(actor, "grappled");
  const maxTier = 9;
  const tierOpts = Array.from({ length: maxTier - formTier + 1 }, (_, i) => formTier + i)
    .map((t) => `<option value="${t}">${t}${t === formTier ? " (the Form's tier)" : ""}</option>`).join("");
  const boosts = OVERSPEAK.map((o) => `<div class="aod-row"><label><input type="checkbox" name="os_${o.id}"> ${o.label}</label>
    ${o.feat ? `<label class="aod-small"><input type="checkbox" name="feat_${o.id}"> I have ${o.feat} (+1 instead of +2)</label>` : ""}</div>`).join("");
  const res = await DialogV2().prompt({
    window: { title: `Speak ${name.name}: ${form?.form ?? vis.name}` },
    position: { width: 460 },
    content: `<div class="aod-dialog">
      <p>${known ? "<strong>Known Form.</strong> +1 Strain." : "<strong>Improvised.</strong> +2 Strain."} ${formTier === 0 ? "Cantrips add no Strain but Surge on a natural 1." : ""}</p>
      <label>Slot tier <select name="tier">${tierOpts}</select></label>
      <fieldset><legend>Overspeak (+2 Strain each)</legend>${boosts}</fieldset>
      <label><input type="checkbox" name="cond" ${autoCond ? "checked" : ""}> Below half HP, frightened or grappled (+1 Strain)</label>
      <label><input type="checkbox" name="noslot"> Don't mark a slot used</label>
    </div>`,
    ok: { label: "Cast", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res) return;
  const tier = Number(res.tier);
  let gain = 0; const notes = [];
  if (!known) { gain += 2; notes.push("improvised +2"); }
  else if (formTier >= 1) { gain += 1; notes.push("Form +1"); }
  for (const o of OVERSPEAK) if (res[`os_${o.id}`]) { const c = res[`feat_${o.id}`] ? 1 : 2; gain += c; notes.push(`${o.label.toLowerCase()} +${c}`); }
  if (res.cond) { gain += 1; notes.push("under pressure +1"); }
  const before = data.strain, after = before + gain;
  const surgeRoll = await new Roll("1d20").evaluate();
  const sr = surgeRoll.total;
  const surged = tier >= 1 ? sr <= after : sr === 1;
  let surge = null, surgeRoll12 = null, finalStrain = after;
  const updates = { strain: after };
  if (surged) {
    surgeRoll12 = await new Roll("1d12").evaluate();
    surge = SURGES[surgeRoll12.total];
    if (surgeRoll12.total === 11) { finalStrain = 0; updates.strain = 0; }
    if (surgeRoll12.total === 6) updates.lostNames = [...new Set([...data.lostNames, name.id])];
  }
  await setData(actor, updates);
  if (!res.noslot) await useSlot(actor, "name", tier);
  await syncStrainCondition(actor, finalStrain, before);
  const wis = abilityMod(actor, "wis");
  const cl = casterLevel(actor, "name", data);
  const bm = BENCHMARKS[tier];
  const stage = strainStage(finalStrain);
  const body = `
    <p><strong>${esc(name.name)} × ${esc(vis.name)}</strong>${form ? ` — <em>${esc(form.form)}</em> (tier ${form.tier})` : " — improvised"} from a tier ${tier} slot. CL ${cl}, save DC <strong>${10 + tier + wis}</strong>.</p>
    ${form?.note ? `<p>${esc(form.note)}</p>` : ""}
    <p class="aod-note">${esc(vis.shape)}. Damage type: ${esc(name.damage)}; on a failed save: ${esc(name.rider)}.${bm ? ` Benchmarks at tier ${tier}: single ${bm.single}, area ${bm.area}, ${bm.burst}, ${bm.duration}.` : ""}</p>
    <div class="aod-strain-line">Strain ${before} → <strong>${after}</strong> <span class="aod-small">(${notes.join(", ") || "no Strain"})</span></div>
    <div class="aod-surge ${surged ? "aod-surged" : ""}">Surge die: <strong>${sr}</strong> ${tier >= 1 ? `vs Strain ${after}` : "(cantrip: Surges on a 1)"} — ${surged ? `<strong>SURGE!</strong> d12 = ${surgeRoll12.total}: <strong>${surge.label}</strong>. ${surge.effect}` : "no Surge."}</div>
    ${surgeRoll12?.total === 11 ? "<p>Strain resets to 0.</p>" : ""}
    <div class="aod-stage aod-stage-${stage.id}">${stage.label}: ${stage.effect}</div>`;
  const rolls = [surgeRoll]; if (surgeRoll12) rolls.push(surgeRoll12);
  return postCard({ actor, title: form?.form ?? `${name.name} ${vis.name}`, subtitle: "Name magic", body, rolls, icon: "fa-solid fa-wind",
    flags: { kind: "name-cast", noGlory: true } });
}

export async function meditate(actor) {
  const data = getData(actor);
  const drop = Math.max(1, abilityMod(actor, "wis"));
  const next = Math.max(0, data.strain - drop);
  await setData(actor, { strain: next });
  await syncStrainCondition(actor, next, data.strain);
  await postCard({ actor, title: "Meditation", icon: "fa-solid fa-spa",
    body: `<p>Ten quiet minutes. Strain ${data.strain} → <strong>${next}</strong> (${strainStage(next).label}).</p>` });
}

export async function deliriumSave(actor) {
  const data = getData(actor);
  const will = foundry.utils.getProperty(actor, "system.attributes.savingThrows.will.total") ?? 0;
  const w = woundEffects(data);
  return rollCheck({ actor, title: "Delirium", subtitle: "Will save against Strain", kind: "save",
    parts: [["Will", will], ["Blow to the head", w.blowToHead ? -2 : 0]], dc: 10 + data.strain,
    extraHTML: "<p class='aod-note'>On a failure, act confused for 1 round.</p>" });
}

/* ================================================================ Runic magic */
export function validateStave(tier, runes, { freeMods = [] } = {}) {
  const errors = [], warnings = [];
  const capacity = 2 + tier;
  const list = runes.map((r) => ({ ...r, def: runeById(r.id) })).filter((r) => r.def);
  const effects = list.filter((r) => r.def.type === "effect");
  const targets = list.filter((r) => r.def.type === "target");
  const triggers = list.filter((r) => r.def.type === "trigger");
  const freeLeft = new Set(freeMods);
  let spaces = 0;
  for (const r of list) {
    let s = r.def.spaces ?? 1;
    if (r.def.type === "modifier" && freeLeft.has(r.def.id)) { s = 0; freeLeft.delete(r.def.id); }
    spaces += s;
    if ((r.def.minTier ?? 0) > tier) errors.push(`${r.def.name} needs a tier ${r.def.minTier}+ stave.`);
  }
  if (effects.length === 0) errors.push("A stave needs one Effect rune.");
  if (effects.length > (tier >= 6 ? 2 : 1)) errors.push(tier >= 6 ? "At most two Effect runes." : "Only one Effect rune below tier 6.");
  if (targets.length === 0) errors.push("A stave needs a Target rune.");
  if (targets.length > (tier >= 7 ? 2 : 1)) errors.push(tier >= 7 ? "At most two Target runes." : "Two Target runes need a tier 7+ stave.");
  const hasUntil = triggers.some((t) => t.def.id === "until");
  if (triggers.length > (hasUntil ? 2 : 1)) errors.push(hasUntil ? "Until takes exactly one second Trigger." : "Only one Trigger (Until needs a second).");
  if (hasUntil && triggers.length < 2) errors.push("Until needs a second Trigger.");
  if (spaces > capacity) errors.push(`Too many runes: ${spaces} spaces used, the stave holds ${capacity}.`);
  if (effects.length === 2) warnings.push("With two Effects, each works as a stave 3 tiers lower.");
  if (triggers.length === 0) warnings.push("No Trigger: a stave fires when broken, a stone where it lands.");
  const merk = effects.filter((e) => e.merk).length;
  return { ok: errors.length === 0, errors, warnings, capacity, spaces, merk };
}

export function describeStave(tier, runes) {
  const band = tier <= 2 ? 0 : tier <= 5 ? 1 : 2;
  const effects = runes.filter((r) => runeById(r.id)?.type === "effect");
  const effTier = effects.length > 1 ? Math.max(0, tier - 3) : tier;
  const effBand = effTier <= 2 ? 0 : effTier <= 5 ? 1 : 2;
  const lines = [];
  for (const r of runes) {
    const d = runeById(r.id); if (!d) continue;
    if (d.type === "effect") {
      const txt = r.merk ? (d.merk || d.does) : (d.bands ? d.bands[effects.length > 1 ? effBand : band] : d.does);
      lines.push(`<li><strong>${esc(d.name)}${r.merk ? " (merkstave)" : ""}</strong> — ${esc(r.merk ? "reversed " : "")}${esc(d.meaning ?? d.type)}: ${esc(txt)}</li>`);
    } else {
      lines.push(`<li><strong>${esc(d.name)}</strong> <span class="aod-small">${d.type}</span> — ${esc(d.does ?? "")}</li>`);
    }
  }
  return `<ul class="aod-rune-list">${lines.join("")}</ul>`;
}

export function recipeText(runes) {
  return runes.map((r) => { const d = runeById(r.id); return d ? (r.merk ? `reversed ${d.name}` : d.name) : "?"; }).join(" + ");
}

/** Carve a stave from the builder or a recipe. field=true means carving in the field (Inscription check). */
export async function carveStave(actor, { tier, runes, name = "", field = false }) {
  const data = getData(actor);
  const check = validateStave(tier, runes, { freeMods: data.freeModFeats });
  if (!check.ok) return ui.notifications.error(check.errors.join(" "));
  const limit = staveLimit(actor, data);
  const staves = [...data.staves];
  const stave = { id: foundry.utils.randomID(), name: name || recipeText(runes), tier, runes, maker: actor.name,
    cl: casterLevel(actor, "runic", data), dc: 10 + tier + abilityMod(actor, "int"), bug: null, created: Date.now() };
  if (!field) {
    await useSlot(actor, "runic", tier);
    staves.push(stave);
    let dark = "";
    if (limit > 0 && staves.length > limit) { const old = staves.shift(); dark = `<p class="aod-note">${esc(old.name)} goes dark (charged-stave limit ${limit}).</p>`; }
    await setData(actor, { staves });
    return postCard({ actor, title: `Carved: ${stave.name}`, subtitle: `Tier ${tier} stave, from the runebook`, icon: "fa-solid fa-staff-snake",
      body: describeStave(tier, runes) + `<p>CL ${stave.cl}, DC ${stave.dc}. Anyone can fire it with these numbers.</p>${dark}` });
  }
  // Field carving: Inscription check d20 + CL + Int (− ACP) vs 15 + 2 × tier (+2 per merkstave)
  const useAcp = game.settings.get(MODULE_ID, "acpOnInscription");
  const parts = [["CL", stave.cl], ["Int", abilityMod(actor, "int")], ["Armour check penalty", useAcp ? -armorCheckPenalty(actor) : 0]];
  const dc = 15 + 2 * tier + 2 * check.merk;
  const { formula, breakdown } = buildFormula(parts);
  const roll = await new Roll(formula).evaluate();
  const nat = naturalD20(roll);
  const diff = roll.total - dc;
  // success / bug (miss by 1–4) / crash (miss by 5+); natural 20 and 1 shift one step
  let step = diff >= 0 ? 2 : diff >= -4 ? 1 : 0;
  if (nat === 20) step = Math.min(2, step + 1);
  if (nat === 1) step = Math.max(0, step - 1);
  await useSlot(actor, "runic", tier);
  const hide = game.settings.get(MODULE_ID, "hideBugs");
  const runesHTML = describeStave(tier, runes);
  const head = `<div class="aod-roll-line"><span class="aod-total">${roll.total}</span><span class="aod-breakdown">d20 ${nat}${breakdown ? ", " + breakdown : ""} vs DC ${dc}</span></div>`;
  const time = `<p class="aod-note">Carving takes a full-round action per rune (${runes.length} rounds) and provokes each round.</p>`;
  if (step === 0) {
    await postCard({ actor, title: `Crash! ${stave.name}`, subtitle: "Field inscription", icon: "fa-solid fa-burst", rolls: [roll],
      body: head + `<div class="aod-degree aod-deg-0"><span class="aod-deg-label">Crash</span></div><p>The stave fires immediately on the nearest valid target, which may be the carver.</p>` + runesHTML,
      flags: { kind: "inscription", noGlory: true } });
    return;
  }
  if (step === 1) {
    const bugRoll = await new Roll("1d6").evaluate();
    stave.bug = { roll: bugRoll.total, ...BUGS[bugRoll.total] };
  }
  staves.push(stave);
  let dark = "";
  if (limit > 0 && staves.length > limit) { const old = staves.shift(); dark = `<p class="aod-note">${esc(old.name)} goes dark (charged-stave limit ${limit}).</p>`; }
  await setData(actor, { staves });
  if (stave.bug && hide) {
    await postCard({ actor, title: `Carved: ${stave.name}`, subtitle: "Field inscription", icon: "fa-solid fa-staff-snake",
      body: `<p>The stave is carved. Whether it holds a Bug, only the runes know.</p>${time}${dark}`, flags: { kind: "inscription" } });
    await postCard({ actor, title: `Bug in ${actor.name}'s stave`, subtitle: "GM only", whisperGM: true, rolls: [roll],
      body: head + `<p><strong>${esc(stave.bug.label)}</strong> (d6 ${stave.bug.roll}). ${esc(stave.bug.effect)}</p><p>Decide how the runes, read literally, differ from the carver's intent.</p>` + runesHTML,
      flags: { kind: "inscription", noGlory: true } });
  } else {
    const deg = stave.bug ? `<div class="aod-degree aod-deg-1"><span class="aod-deg-label">Bug: ${esc(stave.bug.label)}</span></div><p>${esc(stave.bug.effect)}</p>`
      : `<div class="aod-degree aod-deg-2"><span class="aod-deg-label">Works as intended</span></div>`;
    await postCard({ actor, title: `Carved: ${stave.name}`, subtitle: "Field inscription", icon: "fa-solid fa-staff-snake", rolls: [roll],
      body: head + deg + runesHTML + time + dark, flags: { kind: "inscription", noGlory: true } });
  }
}

export async function fireStave(actor, staveId, { keep = false } = {}) {
  const data = getData(actor);
  const stave = data.staves.find((s) => s.id === staveId);
  if (!stave) return;
  const staves = keep ? data.staves : data.staves.filter((s) => s.id !== staveId);
  await setData(actor, { staves });
  await postCard({ actor, title: stave.name, subtitle: `Tier ${stave.tier} stave fired · made by ${esc(stave.maker)}`, icon: "fa-solid fa-staff-snake",
    body: describeStave(stave.tier, stave.runes) + `<p>Caster level <strong>${stave.cl}</strong>, save DC <strong>${stave.dc}</strong>.</p>` });
  if (stave.bug) await postCard({ actor, title: `Bug fires: ${stave.name}`, subtitle: "GM only", whisperGM: true,
    body: `<p><strong>${esc(stave.bug.label)}.</strong> ${esc(stave.bug.effect)}</p>` });
}

/* ================================================================ Divine magic */
export async function changeFavor(actor, delta, reason = "") {
  const data = getData(actor);
  const next = Math.max(-5, Math.min(5, data.favor + delta));
  await setData(actor, { favor: next });
  const god = godById(data.patron);
  const signNow = next >= 3 && data.favor < 3, signGone = next < 3 && data.favor >= 3;
  let body = `<p>Favor with ${esc(god?.name ?? "the god")}: ${signed(data.favor)} → <strong>${signed(next)}</strong>${reason ? ` (${esc(reason)})` : ""}.</p>`;
  if (signNow && god) body += `<p><strong>The sign shows:</strong> ${esc(god.sign)}</p>`;
  if (signGone && god) body += `<p>The sign fades.</p>`;
  if (next === 5 && god) body += `<p><strong>Great favor:</strong> ${esc(god.great)} You may also petition once per week without spending a Boon.</p>`;
  if (next === -5) body += `<p><strong>The god stops answering petitions.</strong> Only liturgy still works.</p>`;
  await postCard({ actor, title: "Favor", icon: "fa-solid fa-hands-praying", body });
}

export async function petition(actor) {
  const data = getData(actor);
  const patron = godById(data.patron);
  if (!patron) return ui.notifications.warn("Choose a patron god on the Saga sheet first.");
  const godOpts = GODS.map((g) => `<option value="${g.id}" ${g.id === patron.id ? "selected" : ""}>${g.name} (${PRIESTHOODS[g.priesthood].label})</option>`).join("");
  const res = await DialogV2().prompt({
    window: { title: "Petition" }, position: { width: 480 },
    content: `<div class="aod-dialog">
      <label>Petition to <select name="god">${godOpts}</select></label>
      <label>Tier (up to the Boon spent) <input type="number" name="tier" value="1" min="0" max="9"></label>
      <label>The request, in plain words <textarea name="words" rows="2" placeholder="Heal the infestation around Dawn"></textarea></label>
      <label>Phrasing <select name="phr"><option value="0">Neutral</option><option value="2">In the god's own terms or serving its tenets (+2)</option><option value="-2">Vague, or against its nature (−2)</option></select></label>
      <label><input type="checkbox" name="outside"> Outside the god's domains (+5 DC; the god picks the shape)</label>
      <label><input type="checkbox" name="enemy"> On behalf of an ordained enemy-priesthood member (−4)</label>
      <label><input type="checkbox" name="free" ${data.favor >= 5 && !data.freePetitionUsed ? "" : "disabled"}> Use the weekly free petition (Favor +5, no Boon spent)</label>
      <label><input type="checkbox" name="noslot"> Don't mark a Boon used</label>
      <label>Other modifier <input type="number" name="misc" value="0"></label>
    </div>`,
    ok: { label: "Petition", callback: (e, b) => formData(b.form) }, rejectClose: false,
  });
  if (!res) return;
  const god = godById(res.god);
  const tier = Number(res.tier) || 0;
  const samePriesthood = god.priesthood === patron.priesthood;
  const otherGod = god.id !== patron.id;
  if (!otherGod && data.favor <= -5) return ui.notifications.error(`${god.name} has stopped answering your petitions (Favor −5). Only liturgy still works.`);
  const favor = otherGod ? 0 : data.favor;
  const parts = [["CL", casterLevel(actor, "divine", data)], ["Cha", abilityMod(actor, "cha")], ["Favor", favor], ["Phrasing", Number(res.phr)],
    ["Another god of your priesthood", otherGod && samePriesthood ? -5 : 0], ["Another priesthood", otherGod && !samePriesthood ? -10 : 0],
    ["For an enemy priest", res.enemy ? -4 : 0], ["Other", Number(res.misc) || 0]];
  const dc = 15 + 2 * tier + (res.outside ? 5 : 0);
  const { formula, breakdown } = buildFormula(parts);
  const roll = await new Roll(formula).evaluate();
  const nat = naturalD20(roll);
  const diff = roll.total - dc;
  let key = diff >= 10 ? "grace" : diff >= 0 ? "granted" : diff > -10 ? "interpreted" : "price";
  if (nat === 1) key = "price";
  const r = PETITION_RESULTS[key];
  const updates = {};
  if (res.free) updates.freePetitionUsed = true;
  if (Object.keys(updates).length) await setData(actor, updates);
  if (!res.free && !res.noslot) await useSlot(actor, "divine", tier);
  let extra = "";
  if (otherGod && !samePriesthood) {
    await setData(actor, { favor: Math.max(-5, data.favor - 2) });
    extra += `<p class="aod-note">Petitioning another priesthood costs 2 Favor with ${esc(patron.name)} (now ${signed(Math.max(-5, data.favor - 2))}). ${esc(god.name)} knows whom you normally serve.</p>`;
  }
  const body = `
    ${res.words ? `<blockquote class="aod-words">“${esc(res.words)}”</blockquote>` : ""}
    <div class="aod-roll-line"><span class="aod-total">${roll.total}</span><span class="aod-breakdown">d20 ${nat}${breakdown ? ", " + breakdown : ""} vs DC ${dc}</span></div>
    <div class="aod-degree aod-pet-${key}"><span class="aod-deg-label">${r.label}</span></div>
    <p>${esc(r.text)}</p>
    <p class="aod-note"><strong>${esc(god.name)} reads every request this way:</strong> ${esc(god.bias)}</p>
    ${key === "price" ? `<p class="aod-note"><strong>Typical Prices:</strong> ${esc(god.prices)}</p><div class="aod-card-buttons"><button type="button" data-aod-action="refuse-price"><i class="fa-solid fa-ban"></i> Refuse the Price (−1 Favor)</button></div>` : ""}
    ${extra}`;
  await postCard({ actor, title: `Petition to ${god.name}`, subtitle: `Tier ${tier}${res.outside ? ", outside the god's domains" : ""}`, icon: "fa-solid fa-hands-praying",
    body, rolls: [roll], flags: { kind: "petition", noGlory: true, result: key, actorUuid: actor.uuid } });
}

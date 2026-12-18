import { MODULE_ID, DEGREES } from "./config.mjs";

/**
 * Degrees of success (Core rules):
 *  beat DC by 10+ = critical success, meet = success, miss by 1–9 = failure, miss by 10+ = critical failure.
 *  Natural 20 improves one degree, natural 1 worsens one degree.
 *  Attacks: natural 20 always hits, natural 1 always misses; a natural roll in the threat range
 *  improves a hit by one degree.
 * Returns 0..3 (0 = critical failure / bad miss, 3 = critical success / critical hit).
 */
export function degreeOf(total, dc, natural, { mode = "check", threat = 20 } = {}) {
  const diff = total - dc;
  let d = diff >= 10 ? 3 : diff >= 0 ? 2 : diff > -10 ? 1 : 0;
  if (natural === 20) d += 1;
  else if (natural === 1) d -= 1;
  if (mode === "attack") {
    if (natural !== 20 && natural >= threat && d >= 2) d += 1;
    if (natural === 20) d = Math.max(d, 2);
    if (natural === 1) d = Math.min(d, 1);
  }
  return Math.max(0, Math.min(3, d));
}

export function degreeLabel(d, mode = "check") {
  return (DEGREES[mode] ?? DEGREES.check)[d];
}

/** First d20 natural result of a roll, or null. */
export function naturalD20(roll) {
  const die = roll?.dice?.find((d) => d.faces === 20);
  const r = die?.results?.find((x) => x.active !== false && !x.discarded);
  return r ? r.result : null;
}

export function hasD20(roll) {
  return !!roll?.dice?.some((d) => d.faces === 20);
}

export function esc(s) {
  return foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function signed(n) {
  n = Number(n) || 0;
  return n >= 0 ? `+${n}` : `${n}`;
}

/** Build a formula from labelled parts, dropping zeros. */
export function buildFormula(parts) {
  let f = "1d20";
  const shown = [];
  for (const [label, value] of parts) {
    const v = Number(value) || 0;
    if (!v) continue;
    f += ` ${v >= 0 ? "+" : "-"} ${Math.abs(v)}`;
    shown.push(`${esc(label)} ${signed(v)}`);
  }
  return { formula: f, breakdown: shown.join(", ") };
}

/** Post a card to chat with optional rolls. `flags` go under the module scope. */
export async function postCard({ actor, title, subtitle = "", body = "", rolls = [], flags = {}, whisperGM = false, blind = false, icon = "" }) {
  const content = `<div class="aod-card">
    <header class="aod-card-head">${icon ? `<i class="${icon}"></i>` : ""}<div><h3>${esc(title)}</h3>${subtitle ? `<span class="aod-sub">${subtitle}</span>` : ""}</div></header>
    <div class="aod-card-body">${body}</div></div>`;
  const data = {
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
    rolls,
    flags: { [MODULE_ID]: { card: true, ...flags } },
  };
  if (blind) applyMode(data, "blind");
  else if (whisperGM) applyMode(data, "gm");
  return ChatMessage.create(data);
}

/** v14: ChatMessage.applyMode (message modes); falls back to the older roll-mode call. */
export function applyMode(data, mode) {
  if (typeof ChatMessage.applyMode === "function") return ChatMessage.applyMode(data, mode ?? undefined);
  return ChatMessage.applyRollMode(data, mode ?? game.settings.get("core", "rollMode"));
}

/** Render the degree box used on cards and on annotated PF1e messages. */
export function degreeBox(roll, dc, mode = "check", threat = 20) {
  const nat = naturalD20(roll);
  const d = degreeOf(roll.total, dc, nat, { mode, threat });
  const label = degreeLabel(d, mode);
  const natTxt = nat === 20 ? " · natural 20" : nat === 1 ? " · natural 1" : "";
  return { degree: d, html: `<div class="aod-degree aod-deg-${d}"><span class="aod-deg-label">${label}</span><span class="aod-deg-vs">${roll.total} vs ${mode === "attack" ? "AC" : "DC"} ${dc}${natTxt}</span></div>` };
}

/**
 * A generic d20 check with degrees of success.
 * kind: skill | save | attack | maneuver | concentration | check (Glory rerolls allowed for save/attack/maneuver)
 */
export async function rollCheck({ actor, title, subtitle = "", parts = [], dc = null, mode = "check", threat = 20, kind = "check", extraHTML = "", flags = {}, rollMode = null }) {
  const { formula, breakdown } = buildFormula(parts);
  const roll = await new Roll(formula).evaluate();
  let body = `<div class="aod-roll-line"><span class="aod-total">${roll.total}</span><span class="aod-breakdown">d20 ${naturalD20(roll)}${breakdown ? ", " + breakdown : ""}</span></div>`;
  let degree = null;
  if (Number.isFinite(dc)) {
    const box = degreeBox(roll, dc, mode, threat);
    degree = box.degree;
    body += box.html;
  }
  body += extraHTML;
  if (["save", "attack", "maneuver"].includes(kind)) {
    body += `<div class="aod-card-buttons"><button type="button" data-aod-action="glory-reroll"><i class="fa-solid fa-crown"></i> Reroll for 1 Glory</button></div>`;
  }
  const msgData = {
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="aod-card"><header class="aod-card-head"><div><h3>${esc(title)}</h3>${subtitle ? `<span class="aod-sub">${subtitle}</span>` : ""}</div></header><div class="aod-card-body">${body}</div></div>`,
    rolls: [roll],
    flags: { [MODULE_ID]: { card: true, kind, dc, mode, threat, title, subtitle, parts, degree, actorUuid: actor?.uuid, ...flags } },
  };
  applyMode(msgData, rollMode);
  await ChatMessage.create(msgData);
  return { roll, degree };
}

/** Ask for DC and a situational bonus before a check. Returns null if cancelled. */
export async function askDC({ title, defaultDC = "", extraFields = "" }) {
  const content = `<div class="aod-dialog">
    <label>DC <input type="number" name="dc" value="${defaultDC}" placeholder="none" autofocus></label>
    <label>Situational bonus <input type="number" name="bonus" value="0"></label>
    ${extraFields}</div>`;
  try {
    return await foundry.applications.api.DialogV2.prompt({
      window: { title },
      content,
      ok: {
        label: "Roll",
        callback: (event, button) => {
          const fd = new foundry.applications.ux.FormDataExtended(button.form).object;
          return fd;
        },
      },
      rejectClose: false,
    });
  } catch { return null; }
}

import { MODULE_ID } from "./config.mjs";
import { hasD20, degreeBox, esc } from "./rolls.mjs";
import { gloryReroll } from "./actions.mjs";
import { changeFavor } from "./magic.mjs";
import { defenses } from "./actor-data.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;

/** Store the active DC on new d20 messages that are not the module's own cards. */
export function onPreCreateChatMessage(message, data, options, userId) {
  if (userId !== game.user.id) return;
  const f = message.flags?.[MODULE_ID];
  if (f?.card || Number.isFinite(f?.dc)) return;
  const dc = game.settings.get(MODULE_ID, "activeDC");
  if (!Number.isFinite(dc)) return;
  if (!message.rolls?.some(hasD20)) return;
  message.updateSource({ [`flags.${MODULE_ID}.dc`]: dc, [`flags.${MODULE_ID}.mode`]: "check" });
}

/** Add degree boxes, the Degree button and card button handlers. */
export function onRenderChatMessage(message, html) {
  const f = message.flags?.[MODULE_ID] ?? {};
  const content = html.querySelector(".message-content") ?? html;

  // Module cards: wire buttons
  for (const btn of html.querySelectorAll("[data-aod-action]")) {
    btn.addEventListener("click", (ev) => onCardButton(ev, message));
  }
  if (f.card) return;

  const rolls = message.rolls ?? [];
  const d20s = rolls.map((r, i) => [r, i]).filter(([r]) => hasD20(r));
  if (!d20s.length) return;
  if (!game.settings.get(MODULE_ID, "degreesOnAllRolls")) return;

  const box = document.createElement("div");
  box.classList.add("aod-annot");
  if (Number.isFinite(f.dc)) {
    const mode = f.mode ?? "check";
    for (const [roll, i] of d20s) {
      const { html: h } = degreeBox(roll, f.dc, mode, f.threat ?? 20);
      const wrap = document.createElement("div");
      wrap.classList.add("aod-annot-row");
      wrap.innerHTML = h + (mode !== "check" || f.kind === "save" || f.allowReroll
        ? `<button type="button" class="aod-mini" data-aod-reroll="${i}" title="Reroll this d20 for 1 Glory"><i class="fa-solid fa-crown"></i></button>` : "");
      box.append(wrap);
    }
  }
  if (message.isAuthor || game.user.isGM) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.classList.add("aod-mini", "aod-degree-btn");
    btn.innerHTML = `<i class="fa-solid fa-scale-balanced"></i> ${Number.isFinite(f.dc) ? "Change DC" : "Degree of success"}`;
    btn.addEventListener("click", () => setMessageDC(message));
    box.append(btn);
  }
  content.append(box);
  for (const b of box.querySelectorAll("[data-aod-reroll]")) {
    b.addEventListener("click", () => gloryReroll(message, Number(b.dataset.aodReroll)));
  }
}

async function setMessageDC(message) {
  const target = game.user.targets.first()?.actor;
  const def = target ? defenses(target) : {};
  const quick = target ? `<p>Target: <strong>${esc(target.name)}</strong>
     ${Number.isFinite(def.ac) ? `<button type="button" data-fill="${def.ac}" data-mode="attack">AC ${def.ac}</button>` : ""}
     ${Number.isFinite(def.touch) ? `<button type="button" data-fill="${def.touch}" data-mode="attack">Touch ${def.touch}</button>` : ""}
     ${Number.isFinite(def.flat) ? `<button type="button" data-fill="${def.flat}" data-mode="attack">Flat-footed ${def.flat}</button>` : ""}
     ${Number.isFinite(def.cmd) ? `<button type="button" data-fill="${def.cmd}" data-mode="check">CMD ${def.cmd}</button>` : ""}</p>` : "<p class='aod-note'>Target a token to fill in its AC or CMD.</p>";
  const f = message.flags?.[MODULE_ID] ?? {};
  const res = await DialogV2().prompt({
    window: { title: "Degree of success" },
    content: `<div class="aod-dialog">${quick}
      <label>DC or AC <input type="number" name="dc" value="${f.dc ?? ""}"></label>
      <label>Read as <select name="mode"><option value="check" ${f.mode !== "attack" ? "selected" : ""}>Check or save</option><option value="attack" ${f.mode === "attack" ? "selected" : ""}>Attack (natural 20 hits, natural 1 misses)</option></select></label>
      <label>Threat range starts at <input type="number" name="threat" value="${f.threat ?? 20}" min="2" max="20"></label>
      <label><input type="checkbox" name="reroll" ${f.allowReroll ? "checked" : ""}> Glory reroll allowed (save or maneuver)</label></div>`,
    render: (event, dialog) => {
      const el = dialog.element;
      for (const b of el.querySelectorAll("[data-fill]")) b.addEventListener("click", () => {
        el.querySelector("[name=dc]").value = b.dataset.fill;
        el.querySelector("[name=mode]").value = b.dataset.mode;
      });
    },
    ok: { label: "Apply", callback: (e, b) => new foundry.applications.ux.FormDataExtended(b.form).object }, rejectClose: false,
  });
  if (!res) return;
  const dc = res.dc === "" || res.dc === null || res.dc === undefined ? null : Number(res.dc);
  await message.update({ [`flags.${MODULE_ID}`]: { dc: Number.isFinite(dc) ? dc : null, mode: res.mode, threat: Number(res.threat) || 20, allowReroll: !!res.reroll } });
}

async function onCardButton(ev, message) {
  ev.preventDefault();
  const action = ev.currentTarget.dataset.aodAction;
  const f = message.flags?.[MODULE_ID] ?? {};
  if (action === "glory-reroll") return gloryReroll(message, 0);
  if (action === "refuse-price") {
    const actor = f.actorUuid ? fromUuidSync(f.actorUuid) : ChatMessage.getSpeakerActor(message.speaker);
    if (!actor?.isOwner) return ui.notifications.warn("Only the petitioner can refuse the Price.");
    return changeFavor(actor, -1, "refused a Price");
  }
}

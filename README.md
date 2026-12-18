# Agents of Dawn for Pathfinder 1e

A Foundry VTT module that adds the Agents of Dawn saga rules to the Pathfinder 1e system.

- Foundry VTT v14 (verified on build 14.371)
- Pathfinder 1e system 12.0 or later

## Installing

In Foundry, go to **Add-on Modules → Install Module** and paste this into **Manifest URL**:

```
https://github.com/Legoho/agents-of-dawn/releases/latest/download/module.json
```

Then enable **Agents of Dawn** in a Pathfinder 1e world under *Manage Modules*. New versions show an **Update** button in Foundry's module list.

## Releasing a new version

1. Commit your changes. Compendium contents live as JSON in `src/packs/`; the database files in `packs/` are built during the release and never committed.
2. Push a tag like `v0.1.2` (`git tag v0.1.2 && git push origin v0.1.2`), or publish a GitHub release with that tag.
3. The *Release* workflow creates the release if needed, sets the version and download link in `module.json`, builds the compendiums, and attaches `module.json` and `agents-of-dawn.zip` to the release.

To build the compendiums locally: `npm install`, then `npm run build:packs`.

## What it adds

**Saga sheet.** Every actor sheet gets a **Saga sheet** button in its header (also in the Actors sidebar right-click menu and on Shift+G). It has six tabs:

| Tab | What's on it |
| --- | --- |
| Saga | Glory (0–5) with Earn and Spend menus, boasts, Wounds (d8 table), the nine-beast alignment grid with drift marks, notes |
| Skills | The 27 saga skills and 8 modern skills, with ranks, class skills (+3), armour check penalty, Strain sickness and Wound penalties, and kit modifiers for modern skills |
| Runes | Slots, a rune builder that enforces capacity, minimum tiers and the Effect/Target/Trigger rules, a runebook, charged staves, field carving with Inscription checks, Bugs and Crashes, runes known |
| Names | Strain with the illness stages, Meditate, the Name × Visualization matrix for your Names, known Forms, casting with Overspeak, Surge die and the d12 Surge table |
| Gods | Patron god, ordination, Favor from −5 to +5 with the god's sign and great favor, petitions with Grace, Granted, Interpreted or Price, and the god's canon |
| Setup | Era, background, traditions, caster level overrides and slot maximums |

Runes, Names and Gods tabs appear when the character has a class of that tradition (matched by name from PF1e class items), or when you switch them on under Setup.

**Degrees of success.** Every d20 roll in chat (PF1e's own attack, save and skill cards included) gets a *Degree of success* button. Set a DC, or pick the targeted token's AC, touch AC or CMD, and the card shows critical success, success, failure or critical failure. Natural 20 and 1 shift one degree, and attacks honour threat ranges. As GM, type `/dc 15` in chat to read every new roll against DC 15 until `/dc off`.

**Glory rerolls.** Attack, save and maneuver results carry a crown button that rerolls for 1 Glory. Glory can't be spent on Surge, Inscription or Petition rolls.

**Automation.** Strain fever sets PF1e's *fatigued* and high fever *exhausted*. Dropping below 0 HP posts a *Roll a Wound* button. In combat, delirious casters get a Will save reminder and Deep bleeding a damage reminder at the start of their turn. A Blow to the head adds 1 Strain at the start of each fight. All of these can be turned off in the module settings.

**Chat commands.** `/dc N`, `/dc off`, `/aod` (open the Saga sheet), `/aod session` (GM: every hero's Glory back to 1, plus Scars of honour), `/aod wound`, `/aod check`.

## Compendiums

| Compendium | Contents |
| --- | --- |
| Rules | All 14 rules docs as journals, one page per section |
| Races | 19 races, Aesterlar included (PF1e race items) |
| Classes | 10 classes (PF1e class items with hit die, BAB and saves) |
| Feats | 150 feats in General, Combat, Metamagic and Teamwork folders |
| Backgrounds | 11 backgrounds (trait items), Earthborn and Saga-born |
| Liturgies | 127 common liturgies by tier and 84 canon liturgies by god (PF1e spell items) |
| Equipment | 352 items: weapons, armour, shields, gear, Dawn-made devices and hopper relics |
| Macros | Open Saga sheet, Set active DC, Start a new session, Roll a Wound, Saga check |

## Known limits of version 0.1

- PF1e 12.0 came out this week and its new code isn't public yet, so the module doesn't change PF1e's own sheet. It keeps its own data on the Saga sheet and only reads PF1e values (ability modifiers, level, armour check penalty, AC, CMD, HP, Will save). PF1e's own Skills tab still shows the PF1e skill list; use the Saga sheet's Skills tab instead.
- Compendium items carry their full text but only basic PF1e numbers (price, weight, armour bonus, spell tier, class hit die and progression). Weapon attacks, race ability adjustments, class features and spell actions still need to be filled in on the items in PF1e.
- PF1e's own attack cards still use its confirmation rolls; read the degree box instead.
- Staves can't yet be handed to another character's sheet; the stave card shows the maker's CL and DC for whoever fires it.

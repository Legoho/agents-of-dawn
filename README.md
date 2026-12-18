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
| Skills | The 27 saga skills and 8 modern skills as PF1e skill items |
| Races | 19 races with PF1e creature type, subtype, size, speeds, ability changes, skill bonuses, darkvision and low-light vision, natural armour, resistances, immunities, conditional notes and languages |
| Racial traits | 88 racial traits and gifts, added to the character with their race |
| Classes | 10 classes with hit die, BAB, saves, class skills, proficiencies, starting wealth and spell slots |
| Class features | 237 class features: each class's features are added automatically as it levels up, and its option lists (rune-secrets, fury powers, callings…) are there to drag in |
| Feats | 150 feats in General, Combat, Metamagic and Teamwork folders |
| Backgrounds | 11 backgrounds (trait items), Earthborn and Saga-born |
| Liturgies | 127 common liturgies by tier and 84 canon liturgies by god (PF1e spell items) |
| Equipment | 352 items: weapons, armour, shields, gear, Dawn-made devices and hopper relics |
| Macros | Open Saga sheet, Set active DC, Start a new session, Roll a Wound, Saga check |

### Using the saga skills on the PF1e sheet

In PF1e's settings, set the skill list to **Agents of Dawn (saga skills)**. The PF1e character sheet then lists the 35 saga skills, racial skill bonuses and class skills apply to them, and the Saga sheet hides its own Skills tab.

### Spell slots

Classes set up PF1e spellcasting that matches the slot tables in the Classes doc: full casters use the Wizard progression, partial casters (Seiðr-seer, Skald) the Magus progression and half casters (Oathsworn, Rune-Warrior) the Paladin progression. Runic and Name magic use PF1e's psychic casting, so armour never adds spell failure. The Skald is set up as an ordained (Charisma, divine) Skald; an unordained Skald changes the spellbook's ability to Wisdom.

## Known limits

- The Saga sheet's Strain and Wound penalties apply to its own rolls, not yet to PF1e's skill and save rolls.
- Natural attacks (Aesterlar claws, the Ylfingar wolf-bite) are described in their racial traits but are not yet attack items.
- PF1e's own attack cards still use its confirmation rolls; read the degree box instead.
- Staves can't yet be handed to another character's sheet; the stave card shows the maker's CL and DC for whoever fires it.

---
name: restaurant-import-workflow
description: Run a complete staged Macro Maxxer restaurant import and hand the resulting review to the human owner.
---

Use the [central command and review guide](../../../docs/phase-3/import-workflow.md). Report the run ID, whether the evidence was live or replayed, the final stage, and the paths to review and manual blockers. A successful staged run can have blocked records. An adapter gap or failed stage requires a human handoff. Repeat a failed collection only when the input or conditions materially change.

Keep the publisher outside the workflow. The owner reviews the exact report digest and selects eligible draft IDs. Agents never create owner approval or invoke publication. See the [publication contract](../../../docs/phase-2/publication.md).

Review Level 1 standard items and core nutrition first, then Level 2 predefined variants. Include supported essential builders in Level 1, then review Level 2 portions and Level 3 advanced customization gaps separately. An unsupported higher level does not hold a supported lower level. Use the existing exact owner approval for each release and retain published IDs and saved configurations when upgrading.

Fixed standard combos with complete nutrition are Level 1. Combo size, side, and drink selections, portions, and predefined variants are Level 2. Essential build-your-own meals are Level 1. Advanced ingredient modifications are Level 3. Report the fixed meal separately from its selectable choices.

Exclude merchandise and packaged retail from core completeness. Track promotional and regional products separately. Prefer comparable official ordering nutrition and tolerate ordinary rounding. Use official nutrition and explicit restrictions first. Where approved for offered ingredient servings, estimated defaults are Light and Half 0.5×, Regular and Side 1×, and Extra 2×. Sum selected combo components. A confirmed option may use a matched fixed serving when compatibility details are missing. Flag the assumption. Preserve standard drink servings and skip out-of-scope ice preferences in coverage. Recipe-difference estimates retain each source panel, formula and assumption. Hold unsupported choices individually and retain applicable freshness and owner approval requirements.

Aim for a working Level 1 preview within five minutes on straightforward sources. Record elapsed processing and actual human minutes by level. Use official product or ordering pages for seasonal nutrition, record scoped availability and expiry, and keep expired items resolvable for saved meals. Four core macros are sufficient unless a calculation needs additional evidence.

Use a specific published serving first. Otherwise scale quantities only for a confirmed same recipe and serving basis. For Chipotle taco ingredients apply one standard portion to three tacos and one third to a single taco. Estimate beverages by liquid-volume ratio only for matched drinks on the same serving basis and retain the ratio and source. Expand combo selectors for matched captured meal branches. Reuse additions only across equivalent source groups and preserve explicit option restrictions. Generic fountain soda may publish the supported sizes without named flavors. Exclude ice preferences and related coverage where out of scope.

## Leftovers pass (every import, before reporting)

After the import and its checks pass, write a "Still unsolved" bullet list: every item left out, every part not removable or not addable, every Estimated value, every source conflict, and every cross-check miss. Then take one more real pass at each bullet yourself: look for other stores, other official pages, name mismatches, makers' labels, or a calculation the rules allow (for example, card minus the listed parts, Estimated). Fix what you can, rerun the checks, and commit. Report only what is still unsolved after that pass, each with the reason it can't be solved and what you tried. Don't wait for the owner to ask "what's left?"

# Rarity Dive v2 — build brief

Single offline HTML file (HTML+CSS+vanilla JS, no CDN/network). Chromebook-friendly: smooth at 30+ fps on weak GPUs, pauses animation when tab hidden, honors prefers-reduced-motion.
Feedback from playtesters: "no autocorrect", "lists too small", "looks meh". Fix all three. Keep every v1 rule (tiers, daily seed, storage try/catch, validator, QUESTIONS format, copy-emoji grid).

## 1. Autocorrect (matching + live help)
- Damerau-Levenshtein (swapped adjacent letters = 1 edit).
- Allowance by compact length: <=3 exact · 4-6 = 1 · 7-10 = 2 · 11+ = 3, never more than 25% of length.
- Also forgive: missing/extra spaces, hyphens, apostrophes, accents, word-order swaps ("federer roger"), "&"/"and", leading "the".
- Numbers and roman numerals must match exactly (no "Toy Story 5" -> "Toy Story 2").
- Ties go to the MORE common answer so typos can't farm rarity.
- Live "Did you mean X?" chip under the input while typing; Tab or click accepts it; Enter submits (and fuzzy-matches anyway).
- NO prefix autocomplete / answer dropdown: that would leak the answer list. A hint only appears when the typed text is already a near-miss (>=4 chars and within allowance) of an answer.

## 2. Bigger lists (~2x)
- Closed sets (African countries, US capitals, elements, F1 champions, presidents) are already complete: grow them with aliases only.
- Open sets: add accurate answers across all six tiers. Accuracy beats count; no invented entries.
- Add many aliases (nicknames, last names, abbreviations, alternate spellings) so correct answers stop being rejected.
- Build with a merge script; duplicates against the existing list are skipped automatically.

## 3. Look: cinematic deep-sea
- Layered, slowly drifting water gradient; sway-y light rays that fade with depth; animated wave band at the surface on home.
- Depth zones by meters: Sunlight (<200), Twilight (200-1000), Midnight (1000+); zone name shown with the depth meter. Background darkens smoothly.
- Marine snow + bioluminescent glow motes that get brighter the deeper you are; a couple of drifting jellyfish silhouettes.
- Big confident type, glass panels, glowing countdown ring (gradient, pulses in last 5 s), chunky input with glow.
- Reveal: sonar-ping ring in the tier colour, tier name large, points count up, bubble burst for tier 4+, special glow for tier 6; answer lists stagger in.
- Depth gauge with tick marks and zone labels. End screen with zone reached.
- Phone to widescreen responsive; no horizontal scroll.

## Acceptance tests (run headless)
Validator clean · typo cases pass/fail as specified · full daily + unlimited run · phone screenshot · blocked-storage run · no network strings in file.

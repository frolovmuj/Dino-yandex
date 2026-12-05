# Desert Difficulty Verification

## Scope

This verification covers only the first, desert route. It keeps the established 9 sections, 2160 m course, 8 checkpoints, and ±18 m safe areas. The other maps and simulation rules remain unchanged. The full campaign difficulty plan is still in progress.

## Changes

The authored route now contains 137 rocks, 22 rotating gates, 16 blowers, and 6 chasms. It includes six named maze encounters: one offset pocket chicane, three four-row zigzags, and two six-row finale mazes. Early sections use triple rock screens; maze walls mix pairs and triples. Wind acceleration peaks at 6.15 m/s².

Geometry checks sample the whole course at 0.5 m intervals and require at least 1.7 m of rock-free raft-center opening per slice. A separate 2D grid search verifies a connected radius-1.15 m route through all six mazes, including transition samples, with meaningful lateral reversals. Existing safe boundaries remain intact.

## Automated Checks

### Tests and build

`npm test` passed: 75/75 tests. `npm run build` passed.

### Physics route

Full-route verification remains incomplete: the latest full check did not finish the desert within its 1800 second conservative QA budget. Local maze and paired-gate fixtures are useful controller checks, but are not evidence of a complete run. The QA controller uses ordinary GameInput traces and the real simulation; paired-gate predictions run on cloned states. Regression tests verify that prediction leaves the live state unchanged and that replay preserves a hot initial fire penalty.

Three simple desert strategies did not finish within 1200 s: no-fire reached 25.37 m at its farthest with 32 returns; pulsed forward reached 25.42 m with 207 returns; center-follow reached 25.51 m with 203 returns.

### Browser checks

Desktop, portrait, touch, and DPR2 browser checks passed. Visual QA captured eight maze views across desktop and portrait; viewport and aspect checks passed with zero browser errors. The run used a temporary Google Fonts stub after an external font request returned `ERR_CONNECTION_RESET`.

## Remaining Verification

The production smoke check once read the jungle timer immediately before Escape and observed a 0.6 s to 0.7 s change; that timing race remains unverified. No manual player sessions were run, so human readability and difficulty progression still need playtesting. This report does not mark the broader campaign plan complete.

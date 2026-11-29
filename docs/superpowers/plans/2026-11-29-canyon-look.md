# Canyon environment and lighting implementation plan

> Execute with superpowers:executing-plans, preserving the user's supplied draft and existing scene details.

**Goal:** Merge and validate the improved low-poly canyon, river and lighting, with reproducible visual comparisons and measured quality presets.

**Architecture:** Keep `createView(canvas)` and `createWorld(scene)` intact. Put art settings and quality presets in `src/scene/look.ts`; retain procedural environment in `world.ts` and existing palms, outcrops and coral barrier. Browser-only inspection stays in the verification script.

**Tech Stack:** strict TypeScript, Babylon.js 8, Vite, existing Playwright/Chrome; no new dependencies.

**Spec:** User attachment, “Вставленный текст.txt”, 2026-11-29; the five phases and acceptance criteria govern this plan.

## Global constraints

- Do not change gameplay, course geometry/constants, controls, UI text or dinosaur/fire models.
- Deep Babylon imports only; no `any` or `ts-ignore`.
- Preserve untracked Yarn files and existing scene work.
- New branch and small local commits; no publication.

## Review focus

- Both banks and plateaus face upward/inward, with readable colored shade.
- Water has complete rock uniforms, consistent image processing/fog and smooth foam.
- Instanced sources occupy intended positions and instances cast visible shadows.
- River decorations stay inside obstacle bounds and markers remain unobscured.
- Retina aiming, resizing, pause and quality fallback work without console warnings.

### Task 1: Preserve and capture baseline

- [x] Create `codex/canyon-look` and snapshot supplied draft separately.
- [x] Run baseline strict typecheck and 23 unit tests.
- [x] Add reproducible browser capture for start, middle, checkpoint, barrier, finish, fire and pause at 1440×900/DPR 2.
- [x] Capture last committed working scene as “before”; record which revision was used.

### Task 2: Merge environment and renderer

- [x] Restore palms, bank variation/outcrops, nests and detailed coral barrier from main.
- [x] Adopt draft strata/AO, faceted cool boulders, groves and bank details; keep decorative stones within real collision bounds.
- [x] Add unified LOOK and low/medium/high URL presets; correct tone mapping, water uniforms and shadows.
- [x] Verify browser shader compilation and scene invariants, then typecheck/build/tests; commit.

### Task 3: Visual tuning and performance

- [x] Inspect and compare all seven before/after pairs; tune one parameter group at a time.
- [x] Measure engine FPS, frame times, draw calls and active meshes for each preset with hardware information.
- [x] Verify DPR 2 aiming, desktop/mobile resize, fire, pause and console; run existing browser and production checks.
- [x] Save final screenshots, raw metrics and settings/limitations report; commit validated result.

## Execution notes

- Working in place on the requested branch preserves dirty user inputs; an additional worktree would omit them.
- Dependencies are already installed through Yarn PnP, so use `yarn` commands without modifying lockfiles.
- No lint script/configuration exists; report that explicitly, use strict compiler and whitespace checks.

## Completion evidence

- Final source and screenshots verified at 1440×900/DPR 2 for low, medium, high; 600 measured frames per scenario.
- Independent review findings (LDR water and instance shadows) reproduced RED, fixed GREEN; geometry regression likewise caught seven driftwood intrusions and now passes.
- Exact results, settings, scope constraints and limitations are in `docs/superpowers/verification/2026-11-29-canyon-look.md`.

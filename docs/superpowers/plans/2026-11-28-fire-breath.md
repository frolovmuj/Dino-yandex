# Fire Breath Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** User-provided dinosaur model with mouth fire, six-second heat budget, overheat penalty and ash recovery.
**Architecture:** Pure fire state machine owned by simulation. Babylon ports the provided model and renders fire/ash from simulation state; DOM HUD and audio follow it.
**Tech Stack:** Existing Babylon.js, TypeScript, Vite and Node tests; no new dependencies.
**Spec:** docs/superpowers/specs/2026-11-28-fire-breath-design.md

## Global Constraints

- 6 seconds to full heat, 1 second penalty, 6 seconds full cooling.
- Early release cools immediately; full overheat locks until cooled.
- Model shape and animations come from user source; existing game camera and renderer remain.
- No thrust on pause, finished state, respawn or held-button restart after overheating.

## Review Focus

- Holding across cooldown must not restart fire without releasing.
- Pause freezes the penalty and ash animation; respawn cannot refill heat.
- Turn direction, mouth position and recoil agree visually.
- Short bursts cool without forcing full overheat.
- UI handles cooling and penalty distinctly on small screens.

## Tasks

- [x] Add `tests/fire.test.ts`, observe RED; implement `src/game/fire.ts` and simulation integration, verify all motion and fire tests.
- [x] Port user model to `src/scene/dino-model.ts` and create mouth attachment; retain raft in `dinosaur.ts`.
- [x] Add `src/scene/fire-effects.ts`; connect jaw, fire intensity, penalty and ash to simulation. Freeze effects on pause.
- [x] Add heat HUD and overheat state messages; update instructions and sound from previous exhaust to fire.
- [x] Add browser checks for the model, partial cooling, penalty and recovery; verify desktop, mobile and production, inspect screenshots.
- [x] Independent review, address material findings, update documentation and save local version.

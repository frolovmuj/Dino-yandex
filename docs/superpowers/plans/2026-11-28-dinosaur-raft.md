# Dinosaur Raft Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Playable local 3D browser prototype featuring a fixed dinosaur, continuous thrust, inertia and an obstacle course.

**Architecture:** Pure TypeScript simulation owns movement, collisions, checkpoint and timing. Babylon.js displays that state; DOM UI and pointer/keyboard input drive a small game controller. Procedural meshes and Web Audio provide original placeholder art and sound without asset downloads.

**Tech Stack:** Babylon.js, TypeScript, Vite, Node test runner (native TypeScript support).

**Spec:** docs/superpowers/specs/2026-11-28-dinosaur-raft-design.md

## Global Constraints

- One dinosaur fixed in the center of a round raft; rotate aim only.
- Hold thrust to accelerate; inertia and opposing thrust for braking.
- Oblique follow camera; 3D visuals with planar movement and collisions.
- Mouse + Space on desktop; independent joystick + hold button on touch.
- Hidden/blurred page pauses and clears held inputs; explicit resume.
- One route, one checkpoint, rotating hazard, finish time and restart.
- Prototype only: no Yandex SDK, paid assets, online mode or publishing.

## Review Focus

- Pointer cancellation or focus loss while thrust held: release inputs and remain paused on return.
- Long frame or fast motion: fixed steps and bounded catch-up, no tunnelling.
- Restart or checkpoint while a button is held: clear thrust and velocity.
- Portrait viewport and simultaneous touches: independently working controls and legible HUD.
- Finish and pause: timer freezes and no hidden drift after completion.

## Files

- `src/game/simulation.ts`: pure state and collision/lifecycle functions.
- `src/game/course.ts`: channel geometry and obstacles shared with rendering.
- `tests/simulation.test.ts`: meaningful motion, collision and lifecycle tests.
- `src/scene/world.ts`: course and environmental meshes.
- `src/scene/dinosaur.ts`: procedural raft and animated dinosaur.
- `src/scene/view.ts`: Babylon engine, camera and state presentation.
- `src/input.ts`: aim, hold, pointer cancellation and two touch controls.
- `src/audio.ts`: synthesized thrust, splash and interface effects.
- `src/main.ts`: fixed-step loop, game actions and UI.
- `src/style.css`, `index.html`: responsive game shell and overlays.
- `README.md`: local launch, controls and prototype limitations.

## Task 1: Deterministic playable simulation and tooling

**Interfaces:** `createGame(): GameState`, `startGame(state)`, `pauseGame(state)`, `resumeGame(state)`, `returnToCheckpoint(state)`, `stepGame(state, input, dt)`; `input = { aimX, aimZ, thrust }`.

- [x] Create npm, TypeScript and Vite configuration; initialize Git on `prototype/dinosaur-raft` in this fresh folder (no existing checkout to isolate).
- [x] Add tests for thrust, inertia, opposing braking, speed limit, banks, checkpoint/reset and frozen timers; run `npm test` and observe missing implementation.
- [x] Implement course and simulation with fixed 1/120-second integration and elapsed race time; run `npm test` expecting all tests to pass.

## Task 2: Visible 3D game and controls

**Interfaces:** `createView(canvas): { render(state, thrust, dt), resize(), dispose() }`; `createInput(canvas, aimCallback): { read(), clear(), dispose() }`; simulation from Task 1.

- [x] Implement procedural dinosaur, raft, river, banks, rocks, trees, rotating barrier, checkpoint and finish.
- [x] Add responsive HUD, start/pause/finish overlays, controls and progress indicator.
- [x] Wire pointer aiming through water-plane picking, keyboard Space, independent touch pointers and reset on blur/cancellation.
- [x] Add restrained synthesized audio unlocked by user interaction, mute, audio pause, thrust and collision response.
- [x] Run `npm run build` and `npm test`; launch local server and manually verify scene and controls in browser.

## Task 3: Verification and handoff

- [x] Add lifecycle regression tests for active thrust during respawn and finish; verify RED then GREEN if a behavior needs correction.
- [x] Inspect desktop and portrait screenshots; browser automation covers start, movement, pause, return/restart, touch cancellation; checkpoint/hazard/finish state changes are covered by simulation tests.
- [x] Run final `npm test` and `npm run build`; record actual browser coverage and device limitations.
- [x] Independent review of game code, fix important findings, update README and progress record.
- [x] Leave the local server running and provide the local URL and concise controls to the user; do not publish.

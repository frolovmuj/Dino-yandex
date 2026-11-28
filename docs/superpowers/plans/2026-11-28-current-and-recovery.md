# River Current and Fire Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Slow automatic downstream drift and a one-second-only overheat lock followed by quick, usable partial recovery.
**Architecture:** Water resistance pulls raft velocity towards a 0.65 m/s downstream current. Fire keeps six-second capacity and one-second ash penalty, then returns to the usable state immediately; full passive recovery takes two seconds.
**Tech Stack:** Existing TypeScript/Babylon/Vite; no new dependencies.
**Spec:** User's two corrections in chat on 2026-11-28, superseding the mandatory six-second cooling lock in the previous fire spec.

## Global Constraints

- Current acts only during active gameplay and participates in existing collision checks.
- Overheat holds heat at 100% for exactly one second; ash then marks recovery start.
- Recovery rate is 100% in two seconds; early release recovers proportionally faster.
- No additional cooling lock. New presses can use a partially replenished reserve.
- Preserve deliberate release/repress after overheating, pause and respawn semantics.

## Review Focus

- Initial drift must be actual displacement, not just a speed display.
- Current must not move the raft before start, on pause or after finish.
- Partial recovery after the one-second penalty must permit firing before full recovery.
- A held button cannot silently repeat overheating or auto-fire.
- UI, tests and documentation must not retain a six-second lock or disabled recovery button.

## Tasks

- [x] Update fire regression tests and add passive river drift test; observe RED.
- [x] Implement faster fire recovery and remove cooling lock; implement water-relative drag.
- [x] Update HUD and instructions; adapt browser tests to current and immediate post-penalty availability.
- [x] Run tests, build, browser and fire-cycle checks; review the focused diff and save the local version.

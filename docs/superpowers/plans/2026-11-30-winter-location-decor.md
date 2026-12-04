# Winter Location Decor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add moderately frequent cartoon cabins and winter characters plus a rare passing Santa sleigh to the winter level.

**Architecture:** Keep terrain and biome assembly in `winter.ts`; put grouped procedural props and deterministic placement in a focused `winter-details.ts` module. Return decoration meshes and an update callback so the biome can animate the sleigh through its existing update hook.

**Tech Stack:** TypeScript, Babylon.js `MeshBuilder`, existing `CourseRuntime`, `QualitySettings`, and winter biome interfaces.

**Spec:** `docs/superpowers/specs/2026-11-30-winter-location-decor-design.md`

## Global Constraints

- Scope is the winter location only; later maps can be handled separately.
- Santa is a rare moving set piece; cabins and small character scenes are more common.
- All models are authored procedurally in the existing Babylon.js style with no external asset dependency.
- Exact counts, spacing, color choices, and primitive composition are implementation calls, tuned to the 270-unit course and sightlines.

## Review Focus

- Maximum and minimum course lengths: placement stays within course bounds and remains deterministic.
- Quality detail density: lower settings reduce optional decoration without removing all landmarks.
- River edges and existing obstacle positions: new scenery remains outside the playable route.
- Biome time updates: Santa moves smoothly through the right-side scene without affecting gameplay.
- Mesh cost and shadows: grouped models share materials where practical and only intended meshes cast shadows.

---

### Task 1: Add procedural winter set dressing

**Files:**
- Create: `src/scene/biomes/winter-details.ts`
- Modify: `src/scene/biomes/winter.ts`
- Modify: `src/scene/biomes/types.ts`, `src/scene/world-types.ts`, `src/scene/world.ts`, `src/scene/level-scene.ts`

**Interfaces:**
- Consumes: `Scene`, `CourseRuntime`, `QualitySettings`, `BiomeHandle` support from existing types.
- Produces: `buildWinterDetails(scene, course, quality)` returning `{ casters: AbstractMesh[], update(time: number, courseZ?: number): void }`.

- [x] **Step 1: Build reusable procedural models**

In `winter-details.ts`, create shared winter materials and grouped prop factories for several cabin silhouettes, snow caps, warm windows, chimney/fire accents, smoke puffs, and small expressive winter people. Use deterministic seeded randomness and mark all prop meshes as winter decorations.

- [x] **Step 2: Place the scenery along both banks**

Place cabins and small character scenes at irregular intervals through the course, outside the shoreline, obstacles, and river sightline. Use `quality.detailDensity` for optional placements while preserving a few key landmarks at all quality levels.

- [x] **Step 3: Add the rare right-side sleigh pass**

Build a grouped Santa, sleigh, and reindeer set piece at a deterministic course position. Return an update callback that animates the group in a single direction across the right bank as the player reaches that section; do not add collision or gameplay effects.

- [x] **Step 4: Integrate winter details**

Call `buildWinterDetails` from `buildWinter`, append its shadow casters to the returned `casters`, and invoke its `update(time, courseZ)` from the winter biome's existing update callback. Pass the current course Z through the world update so the sleigh makes one pass when the player reaches it.

- [x] **Step 5: Verify the implementation**

Run `npm run build` to check TypeScript and production bundling. Inspect a winter-level playthrough for placement, density, shoreline clearance, and sleigh visibility at a few points along the level.

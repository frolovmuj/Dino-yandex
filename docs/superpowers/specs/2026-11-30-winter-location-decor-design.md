# Winter location decor design

## Intent

Give the winter level more life and memorable moments with scattered snowy cabins, friendly cartoon people, and a rare Santa sleigh pass. Keep the river route clear and match the existing dragon and low-poly environment.

## Goals

- Place varied winter cabins and small character scenes along both banks throughout the level at a moderate, irregular frequency.
- Include a cabin with a warm chimney/fire detail and chimney smoke.
- Add a Santa sleigh scene that moves past on the right side and appears less often than static scenery.
- Keep placement deterministic and outside the playable water and obstacle route.
- Respect quality detail density and keep added rendering cost reasonable.

## Non-goals

- Do not change the jungle or desert maps in this pass.
- Do not add gameplay interactions or collisions for scenery.
- Do not load external models or textures.

## Approaches

- Import ready-made models: high detail with asset sourcing, loading, and style-matching overhead.
- Build every object from basic primitives in the winter biome: consistent and self-contained, though detailed character scenes can become cumbersome.
- Combine hand-built primitive models with a few composed scenes: recommended and selected, balancing coherent style with recognizable landmarks.

## Design

Use Babylon.js primitives and the winter biome's existing deterministic placement helpers/material palette. Place cabins and small groups of expressive cartoon winter characters at varied intervals along the snowy banks. Keep them sufficiently far from the shoreline and course obstacles. Use shared materials and grouped meshes where practical. Give selected cabins warm windows, a visible warm stove/fire detail, chimney, and light smoke effect. Build a Santa sleigh and reindeer as a composed scene that crosses the right bank once at a rare, deterministic point in the course; drive its one-way pass from player course progress through the biome update hook.

New meshes are decorative only, tagged as winter decoration, excluded from gameplay collision, and added to shadow casters only where appropriate. Density follows the existing quality setting.

## Constraints and calls

- Scope is the winter location only; later maps can be handled separately.
- Santa is a rare moving set piece; cabins and small character scenes are more common.
- All models are authored procedurally in the existing Babylon.js style with no external asset dependency.
- Exact counts, spacing, color choices, and primitive composition are implementation calls, tuned to the 270-unit course and sightlines.

# Dino Drift lighting

The user chose the second proposed approach: real shadows on water, warm sunlight, cooler shadow fill, and restrained exposure, matching the supplied canyon photograph and HTML concept.

Keep the current Babylon engine, geometry, camera, and gameplay. Replace the unlit river shader with procedural color inside StandardMaterial so the river shares native shadow filtering, fog, and HDR/LDR image processing with the landscape. Use one directional sun and hemispheric fill; do not add render passes or dependencies. Register canyon terrain and the opaque raft as shadow casters. Retune the canyon toward luminous turquoise water and warm stone; preserve the jungle and winter identities.

The alternative was adjusting color and exposure alone; it cannot reproduce the reference's shadows across the river. Implementation details and exact color values remain the implementer's call. Existing uncommitted jungle work must be preserved.

Verify actual water pixels with and without a controlled shadow, inspect canyon screenshots in portrait and desktop, check all three biomes and quality presets, and run the test suite and production build.

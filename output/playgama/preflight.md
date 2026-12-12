# DINO DRIFT 0.2.0 — Playgama preflight, 2026-12-09

Bridge 2.5.2. EN/RU. Desktop, Android, iOS; both orientations. Playgama only. No partner distribution requested.

147 unit tests passed. Production browser checks passed on both maps. SDK host-event harness and layout checks passed at 800×800 desktop, 360×640 phone, 1024×600 tablet. These are Chrome tests, not the complete native device/browser matrix.

## Numbered requirement review

- **1.1.1** Current npm release verified as 2.5.2; installed and bundled locally.
- **1.1.2** SDK first script in head; awaited initialization; no visible game before it; progress, readiness, Bridge storage/language, host pause/audio, ads and feature gates implemented.
- **1.1.3** No payments, leaderboard, multiplayer or social features declared.
- **1.2.1** Source review: no sign-in, external analytics, external asset URLs, outbound links or production domain restrictions.
- **1.2.2** Source review: no sign-in, external analytics, external asset URLs, outbound links or production domain restrictions.
- **1.2.3** Not applicable: corresponding feature is absent.
- **1.2.4** Source review: no sign-in, external analytics, external asset URLs, outbound links or production domain restrictions.
- **1.2.5** Source review: no sign-in, external analytics, external asset URLs, outbound links or production domain restrictions.
- **1.2.6** Source review: no sign-in, external analytics, external asset URLs, outbound links or production domain restrictions.
- **1.2.7** Source review: no sign-in, external analytics, external asset URLs, outbound links or production domain restrictions.
- **1.3.1** Archive and extracted size checked below 300 MB.
- **1.3.2** Root index.html and config verified; archive path names use Latin ASCII.
- **1.3.3** Playgama automatic build check PASSED; archive unpacked, Bridge 2.5.2 FOUND.
- **1.4.1** PARTIAL: Chrome emulation and implementation reviewed; native mobile fullscreen/keyboard/long-press behavior and the full Safari/Firefox/Opera/Edge + OS matrix not verified.
- **1.4.2** PARTIAL: Chrome emulation and implementation reviewed; native mobile fullscreen/keyboard/long-press behavior and the full Safari/Firefox/Opera/Edge + OS matrix not verified.
- **1.4.3** Both orientations supported and declared.
- **1.4.4** Chrome device tests passed. Input considers Bridge device.type plus browser touch capabilities; tablets reported as desktop still show touch controls. Mouse-only desktop keeps keyboard/mouse hints.
- **1.4.5** PARTIAL: Chrome emulation and implementation reviewed; native mobile fullscreen/keyboard/long-press behavior and the full Safari/Firefox/Opera/Edge + OS matrix not verified.
- **1.4.6** Chrome device tests passed. Input considers Bridge device.type plus browser touch capabilities; tablets reported as desktop still show touch controls. Mouse-only desktop keeps keyboard/mouse hints.
- **1.4.7** Chrome device tests passed. Input considers Bridge device.type plus browser touch capabilities; tablets reported as desktop still show touch controls. Mouse-only desktop keeps keyboard/mouse hints.
- **1.5.1** Chrome device tests passed. Input considers Bridge device.type plus browser touch capabilities; tablets reported as desktop still show touch controls. Mouse-only desktop keeps keyboard/mouse hints.
- **1.5.2** Pause uses P and a button. No game Escape handler.
- **1.5.3** Chrome device tests passed. Input considers Bridge device.type plus browser touch capabilities; tablets reported as desktop still show touch controls. Mouse-only desktop keeps keyboard/mouse hints.
- **1.5.4** Chrome device tests passed. Input considers Bridge device.type plus browser touch capabilities; tablets reported as desktop still show touch controls. Mouse-only desktop keeps keyboard/mouse hints.
- **1.5.5** Not applicable: corresponding feature is absent.
- **1.6.1** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.6.2** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.6.3** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.6.4** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.6.5** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.6.6** PARTIAL: desktop works with mouse plus Space; touch joystick/fire tested. One-hand touch ergonomics not physically verified.
- **1.6.7** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.6.8** Reviewed captured menu/gameplay/shops at small-phone, landscape tablet, square and full desktop sizes; controls in viewport and no document scrolling. Internal menu scrolling is intentional.
- **1.7.1** No JS errors or failed assets in tested production scenarios; host mute/pause tested in a harness. Longer native sessions remain unverified.
- **1.7.2** NOT VERIFIED: existing physics-route controller did not finish the canyon within its budget. This is not proof of an impossible route. No changes were made to physics or level content; a human complete play-through is still needed.
- **1.7.3** PARTIAL: Chrome emulation and implementation reviewed; native mobile fullscreen/keyboard/long-press behavior and the full Safari/Firefox/Opera/Edge + OS matrix not verified.
- **1.8.1** Not applicable: corresponding feature is absent.
- **1.8.2** Not applicable: corresponding feature is absent.
- **2.1.1** Bridge-only interstitials at finish/return-to-menu; no game cooldown. Pause/audio and unsupported-ad paths reviewed/tested in a harness. Native ad creative delivery/orientation remains unverified.
- **2.1.2** Bridge-only interstitials at finish/return-to-menu; no game cooldown. Pause/audio and unsupported-ad paths reviewed/tested in a harness. Native ad creative delivery/orientation remains unverified.
- **2.1.3** Bridge-only interstitials at finish/return-to-menu; no game cooldown. Pause/audio and unsupported-ad paths reviewed/tested in a harness. Native ad creative delivery/orientation remains unverified.
- **2.1.4** PARTIAL: Bridge manages full-screen creatives; native ad placement/orientation not tested.
- **2.1.5** PARTIAL: Bridge manages full-screen creatives; native ad placement/orientation not tested.
- **2.1.6** Bridge-only interstitials at finish/return-to-menu; no game cooldown. Pause/audio and unsupported-ad paths reviewed/tested in a harness. Native ad creative delivery/orientation remains unverified.
- **2.1.7** Bridge-only interstitials at finish/return-to-menu; no game cooldown. Pause/audio and unsupported-ad paths reviewed/tested in a harness. Native ad creative delivery/orientation remains unverified.
- **2.2.1** Opt-in shop video promises 250 coins, cosmetics only; unsupported button hidden; unit tests verify reward only on rewarded and no award on cancellation/failure. Native video delivery not tested.
- **2.2.2** Opt-in shop video promises 250 coins, cosmetics only; unsupported button hidden; unit tests verify reward only on rewarded and no award on cancellation/failure. Native video delivery not tested.
- **2.2.3** Opt-in shop video promises 250 coins, cosmetics only; unsupported button hidden; unit tests verify reward only on rewarded and no award on cancellation/failure. Native video delivery not tested.
- **2.2.4** Not applicable: corresponding feature is absent.
- **2.2.5** Opt-in shop video promises 250 coins, cosmetics only; unsupported button hidden; unit tests verify reward only on rewarded and no award on cancellation/failure. Native video delivery not tested.
- **2.3.1** Not applicable: corresponding feature is absent.
- **2.3.2** Not applicable: corresponding feature is absent.
- **2.4.1** Not applicable: no real-money purchases. Coin-only cosmetics use earned in-game currency.
- **2.4.2** Not applicable: no real-money purchases. Coin-only cosmetics use earned in-game currency.
- **2.4.3** Not applicable: no real-money purchases. Coin-only cosmetics use earned in-game currency.
- **2.4.4** Not applicable: no real-money purchases. Coin-only cosmetics use earned in-game currency.
- **2.4.5** Not applicable: no real-money purchases. Coin-only cosmetics use earned in-game currency.
- **2.4.6** Not applicable: no real-money purchases. Coin-only cosmetics use earned in-game currency.
- **2.5.1** No real-money prizes, cash-out, gambling or external store.
- **2.5.2** No real-money prizes, cash-out, gambling or external store.
- **3.1.1** River steering/recoil, increasing hazards, checkpoint/best-time progress and skins. Short device-specific first-run guidance added.
- **3.1.1.1** River steering/recoil, increasing hazards, checkpoint/best-time progress and skins. Short device-specific first-run guidance added.
- **3.1.1.2** River steering/recoil, increasing hazards, checkpoint/best-time progress and skins. Short device-specific first-run guidance added.
- **3.1.1.3** River steering/recoil, increasing hazards, checkpoint/best-time progress and skins. Short device-specific first-run guidance added.
- **3.1.2** River steering/recoil, increasing hazards, checkpoint/best-time progress and skins. Short device-specific first-run guidance added.
- **3.1.3** River steering/recoil, increasing hazards, checkpoint/best-time progress and skins. Short device-specific first-run guidance added.
- **3.2.1** Production passes only Bridge storage to profile store, one batched startup read and queued meaningful writes. Reload/migration/failure handling covered by existing unit tests; native cloud backend behavior not verified here.
- **3.2.2** Production passes only Bridge storage to profile store, one batched startup read and queued meaningful writes. Reload/migration/failure handling covered by existing unit tests; native cloud backend behavior not verified here.
- **3.2.3** Production passes only Bridge storage to profile store, one batched startup read and queued meaningful writes. Reload/migration/failure handling covered by existing unit tests; native cloud backend behavior not verified here.
- **3.3.1** Licensed compressed audio (music, fire and action/UI effects), mute button, initial host permission and pause/audio events. Audio suspension/mute tests passed; human sound-quality review and native host delivery remain pending.
- **3.3.2** Licensed compressed audio (music, fire and action/UI effects), mute button, initial host permission and pause/audio events. Audio suspension/mute tests passed; human sound-quality review and native host delivery remain pending.
- **3.3.3** Licensed compressed audio (music, fire and action/UI effects), mute button, initial host permission and pause/audio events. Audio suspension/mute tests passed; human sound-quality review and native host delivery remain pending.
- **3.3.4** Licensed compressed audio (music, fire and action/UI effects), mute button, initial host permission and pause/audio events. Audio suspension/mute tests passed; human sound-quality review and native host delivery remain pending.
- **3.3.5** Licensed compressed audio (music, fire and action/UI effects), mute button, initial host permission and pause/audio events. Audio suspension/mute tests passed; human sound-quality review and native host delivery remain pending.
- **3.4.1** Bridge language only. English fallback, Russian supported. English menu/shop checked for untranslated Cyrillic; both route labels tested.
- **3.4.2** Bridge language only. English fallback, Russian supported. English menu/shop checked for untranslated Cyrillic; both route labels tested.
- **3.4.3** Bridge language only. English fallback, Russian supported. English menu/shop checked for untranslated Cyrillic; both route labels tested.
- **3.4.4** Not applicable: corresponding feature is absent.
- **3.5.1** Form title DINO DRIFT matches in-game brand.
- **4.1.1** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.2** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.3** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.4** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.5** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.6** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.7** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.8** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.9** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.10** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.11** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.1.12** Source/content review: stylized dinosaur rafting, no restricted themes, multiplayer chat or public nicknames.
- **4.2.1** PARTIAL: new audio is CC0 and fonts OFL with licenses bundled; pre-existing dinosaur source ownership and catalog-wide originality cannot be independently established here.
- **4.2.2** PARTIAL: new audio is CC0 and fonts OFL with licenses bundled; pre-existing dinosaur source ownership and catalog-wide originality cannot be independently established here.
- **4.2.3** PARTIAL: new audio is CC0 and fonts OFL with licenses bundled; pre-existing dinosaur source ownership and catalog-wide originality cannot be independently established here.
- **4.2.4** Game uses its own title, no unrelated brand claims.
- **4.2.5** Game uses its own title, no unrelated brand claims.
- **4.3.1** PARTIAL: existing custom procedural 3D game and new adapted covers reviewed; substantial human refinement and final quality judgment belong to moderation.
- **4.3.2** Custom game UI reviewed; hat emoji removed, SVG icons retained.
- **4.4.1** No submitted player name or user text in telemetry. Only bounded progression/performance events through Bridge.
- **5.1.1** Not applicable: corresponding feature is absent.

Partner-platform requirements: not applicable to this Playgama-only launch.

## Media

Landscape cover uses the existing artwork. Portrait and square are new built-in imagegen adaptations. Prompts: cover-prompts.txt. Three real gameplay screenshots uploaded. Trailer: dino-drift-trailer.mp4 (1920x1080, 30 fps, 30.4 seconds, H.264/AAC, non-fragmented MP4 with faststart). Built using the Playgama game-video skill for capture/intro and FFmpeg for the final edit. See video/storyboard.md.

## Publication status

Held for manual testing at the developer's request. No qualification publication was requested. The console remains DRAFT with no active release.

QA: https://developer.playgama.com/qa-tool/cmxgdd7m8001slk0hvuqy75h3

## Local rebuild — 2026-12-12

147 unit tests and the production build passed. Eight Chrome host-harness configurations passed, including desktop-mode tablets in portrait and landscape, a tablet with a mouse, and mouse-only desktops. Steering and fire were exercised simultaneously. The archive `dino-drift-0.2.0.zip` was rebuilt from the current `dist/`; it has not been uploaded to Playgama. The earlier remote build-check result and archive ID above refer to the December 9 upload.

Optimization sources and archived benchmark reports are documented in `docs/performance.md` and `docs/performance-reports/`.

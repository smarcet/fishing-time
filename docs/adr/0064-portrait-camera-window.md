# ADR-0064: Portrait camera window

## Status
Accepted

## Context
ADR-0063 made portrait playable by fitting the whole sea into the tall,
narrow screen, keeping the background's proportions by cropping its sides.
That left a cramped sea: a 390 px wide strip with the sides of the art cut
off for good. Arcade cabinets and side-scrollers instead show a window onto a
wider world.

## Decision
- The game separates the **world** (the sea: `getSize()`) from the **view**
  (the canvas: `getViewSize()`). Profiles with `worldAspect` (only
  `mobile-portrait`, 16:9) get a world as wide as the landscape sea at the
  screen's height; every other profile keeps world = view, so desktop and
  landscape phones are unchanged.
- A camera (`Game._updateCamera`) keeps the boat in the middle of the window,
  eased (`CAMERA_FOLLOW_LERP = 0.12`) and clamped to the ends of the sea; it
  snaps on resize. The world layer is drawn with `translate(-cameraX, 0)`;
  the HUD (score, helm, clock, tension, power-up icons, banners, result) stays
  in screen space.
- Score popups live in sea coordinates and are shifted by the camera
  (`ScoreSystem.setCameraX`); the helm's "+15s" anchor is converted to sea
  coordinates (`HelmMeter.setCameraX`). Occlusion fades use the boat's screen
  position.
- Fish, spawns, lanes, hook, net and labels all keep using world coordinates.
  The wider sea gets more traffic (`maxActiveTraffic: 16`, 2 pre-seeded per
  lane, spawn intervals × 0.8) so the window stays busy.

## Consequences
- Upright phones see the full background art, scrolling past as the boat
  moves, instead of a squeezed or cropped picture.
- Fish outside the window exist and swim; a boss can arrive out of view (its
  banner still announces it).

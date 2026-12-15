# WanderPop — Inspection Findings & Fix Plan (11 Dec 2026)

## Baseline (before fixes)

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `vitest run` | 27 / 27 passed (8 files) |
| Dev server (`npm run dev`) | boots; 0 console errors; regional → city → walk → landmark flow works |
| Live HUD while walking | ~30 fps, 3D render CPU ≈ 3 ms/frame |

The static checks are green, so the problems below were found by reading the code and
probing the running app (`?debug=true`, `window.__wanderpopBench`).

## Findings, ranked

### P1 — user-visible bugs / waste

1. **Whole React tree re-renders every animation frame while walking.**
   `App`, `MapControls`, `AboutModal` and `PerformanceHUD` call `useWanderPopStore()` with no
   selector, so they subscribe to *every* field. `CityWorld.render()` writes `travelerCoord` and
   `routeProgress` every frame, so ≈60 re-renders/s of the full UI (1,370 DOM mutations in 2 s
   measured). **Fix:** subscribe with `useShallow` selectors listing only the fields each
   component reads; skip no-op `setTravelerCoord` / `setRouteProgress` writes in the store.
2. **Landmark pins never re-label on language switch.** The marker effect skips markers that
   already exist (`if (currentMarkers.has(lm.id)) continue`), so after PT ⇄ EN the pill text and
   aria-label stay in the old language. The aria-label is also hard-coded Portuguese and
   the label is injected through `innerHTML`. **Fix:** remember the locale each marker was
   built with and rebuild markers whose locale differs; build the DOM with `textContent`; use
   the existing (unused) `t.landmarkMarkerAria`.
3. **Click-to-walk teleports the traveler.** `RouteFollower.walkToLonLat` starts the new path
   at the *nearest graph node*, not the traveler's current interpolated position, so the
   figure snaps up to half an edge length. **Fix:** prepend the current pose as waypoint 0 and
   recompute cumulative distances.
4. **Boot fetches don't check HTTP status.** Chunk index, walk graph and landmark manifest are
   parsed without `res.ok`, so a 404 surfaces as an unreadable Zod error. **Fix:** a shared
   `fetchJson(url, label)` helper that throws `"<label> HTTP <status>"`.
5. **Chunk fetches can mount into a disposed world.** On city switch / layer removal,
   `disposeAll()` runs but in-flight `fetchAndMountChunk` calls still finish, build meshes with
   disposed materials and register actors. **Fix:** `disposed` flag checked after each `await`.

### P2 — correctness / robustness

6. **Per-frame O(N) nearest-node scan.** `RouteFollower.step` runs `findNearestNode` (haversine
   over all ~1,379 nodes) every frame only to update `currentNodeId`, which is only read as a
   fallback in `walkToLonLat`. **Fix:** drop it from `step`; resolve lazily when needed.
7. **Endless repaint at regional zoom.** When the intro queue is non-empty but zoom < 15.2 the
   scheduler reports `queuedFolds > 0`, which keeps `triggerRepaint()` firing forever while
   nothing can progress. **Fix:** only active folds / city-scale queues keep the loop alive.
8. **Camera follow fights the user's rotate / pitch.** Only `dragstart` disables follow;
   right-drag rotate or two-finger pitch is overwritten by the follow lerp each frame.
   **Fix:** also detach on user-initiated `rotatestart` / `pitchstart` (and wheel zoom is left
   alone, as before).
9. **Stale debug bench after city switch.** `window.__wanderpopBench` keeps closures over the
   removed map/world. **Fix:** delete it in `onRemove()`.
10. **Hard-coded Portuguese in an i18n app.** Speed tooltip, dock / viewport aria-labels,
    regional traveler aria-label and About stats strip. **Fix:** add locale keys (pt-PT + en).

### P3 — minor

11. **Per-frame allocations in `render()`** (`Matrix4`, `Vector3`, and a `Vector4` per actor in
    `isLocalPointInView`). **Fix:** hoist into reusable class fields.

### Found during live verification (also fixed)

12. **Regional pin restyled ~120×/s during city walk.** `syncRegionalMarkerVisibility` runs on
    every map `move` and rewrote 4 style properties + `aria-hidden` each time, even while hidden.
    Now writes only when the computed values change (DOM mutations while walking: 1,370 → 517
    per 2 s; the remainder is MapLibre's own canvas class and the debug-only HUD).
13. **Speed button double-click lands on the wrong speed** (1× → 4× instead of 8×): `cycleSpeed`
    read a stale render-time value. Now reads live store state.
14. **Vite dev "Invalid hook call" after adding `zustand/react/shallow`**: mid-session dependency
    re-optimization loaded two React copies until reload. Added it to `optimizeDeps.include`.

## Result

- `tsc --noEmit`: 0 errors · `vitest run`: **31 / 31** (9 files, +4 in
  `tests/unit/fixPlanRegression.test.ts`) · `vite build`: OK
- Live (`?debug=true`): explore → walk → pause → pin click → panel → Esc → click-to-walk
  (`WALKING (free)`, no jump) → PT ⇄ EN re-labels pins and aria-labels → city switch to Óbidos
  boots, streams chunks and walks; no console errors on the final load.

### Observed, not a code fix

- The in-app preview pane caps continuous rendering at ~30 fps even when paused with terrain
  off and follow off, while JS work per frame is ≈3 ms and no long animation frames are
  recorded, so that limit is GPU / compositor-side. Re-measure in a normal Chrome window before
  doing render-side optimization.

## Implementation steps

1. `src/camera/JourneyStateMachine.ts` — no-op guards in `setTravelerCoord` / `setRouteProgress`.
2. `src/app/App.tsx`, `src/components/MapControls.tsx`, `src/components/AboutModal.tsx`,
   `src/debug/PerformanceHUD.tsx` — `useShallow` selectors.
3. `src/app/App.tsx` — `fetchJson` helper; locale-aware landmark marker rebuild with
   `textContent`; localized aria-labels.
4. `src/character/RouteFollower.ts` — current-pose-prefixed free-walk path; remove per-frame scan.
5. `src/world/ChunkManager.ts` — `disposed` guard.
6. `src/world/FoldScheduler.ts` — report `queuedFolds` 0 when city reveal inactive.
7. `src/camera/CameraCoordinator.ts` — detach follow on user rotate/pitch.
8. `src/world/CityWorld.ts` — delete bench on remove; reuse matrices/vectors.
9. `src/locales/*.ts` + components — new strings.
10. Tests: add `tests/unit/fixPlan.test.ts` covering (3) no-teleport free walk, (6) step does
    not change behaviour, (7) queued folds at regional zoom, store no-op guards.
11. Verify: `tsc`, `vitest`, `vite build`, then live run in the browser (walk, pause/resume,
    click-to-walk, PT ⇄ EN with a landmark pin visible, city switch).

# WanderPop — Alcobaça | Phase 10.4: Pause / Resume Walking Fix & Navigation Report

**Date:** 11 December 2026  
**Repository:** `E:\_apps\WanderPop`  
**Automated Tests:** `npm.cmd test` — **27 / 27 passed** across 8 test files (`tests/unit/phase10_4PauseResume.test.ts` covers all 8 regression scenarios)  
**Typecheck & Build:** `npm.cmd run typecheck` and `npm.cmd run build` passed with **0 errors**

---

## 1. Confirmed Root Causes

1. **`pose.atEnd` loop stall showing fake "Continuar passeio":** Once the traveler reached the end of the `282.4 m` guided route (`atEnd === true`), `CityWorld.ts` only called `setIsWalking(false)`, leaving the UI displaying **`▶ Continuar passeio`** (`Resume walk`) instead of a completion state. Clicking it restarted `isWalking = true`, immediately hit `pose.atEnd === true` on the next frame, and stalled again (`setIsWalking(false)`).
2. **`journeyState` vs. `isWalking` mismatch:** `CityWorld.render()` gated movement on `journeyState === 'CITY_WALK' && isWalking`, while `App.tsx` `handleToggleWalk` only flipped `isWalking` without restoring `journeyState = 'CITY_WALK'` or clearing `activeLandmarkId` when resuming from `LANDMARK_FOCUS` or `PAUSED`.
3. **Detached camera follow never restored on Resume:** After dragging/panning or inspecting a landmark/house, `cameraFollowsTraveler` stayed `false`, so clicking `"Continuar passeio"` did not smoothly re-engage camera following.
4. **Missing explicit `IDLE | WALKING | PAUSED | COMPLETED` navigation state machine & diagnostics:** Route status, paused/completed state, distance, waypoint index, speed (`m/s`), follow state, and transition history were not unified or exposed in the DEV HUD.

---

## 2. Files Modified & Added

- `src/geo/routeGraph.ts` — Added `waypointIndex` & `totalWaypoints` to `SampledPose`.
- `src/character/RouteFollower.ts` — Added `getDistanceM()`, `getTotalLengthM()`, `setDistanceM()` and `[0, totalLengthM]` distance clamping inside `step()`.
- `src/camera/JourneyStateMachine.ts` — Added `RouteStatus = 'IDLE' | 'WALKING' | 'PAUSED' | 'COMPLETED'`, explicit `startWalk`, `pauseWalk`, `resumeWalk`, `completeWalk`, and `resetWalkToIdle` transitions, preserved completion/pause state across landmark info panels, and added live navigation metrics fields.
- `src/locales/pt-PT.ts` & `src/locales/en.ts` — Added `replayWalk` (`'Repetir passeio'` / `'Replay walk'`).
- `src/components/MapControls.tsx` — Bound `[data-testid="toggle-walk-btn"]` strictly to `routeStatus` (`WALKING` → `❚❚ Pausar passeio`, `PAUSED`/`IDLE` → `▶ Continuar passeio`, `COMPLETED` → `↺ Repetir passeio`) with `data-route-status`.
- `src/camera/CameraCoordinator.ts` — Connected approach/regional/demo/inspect flows to store actions and added `smoothResumeFollow(coord, bearingDeg)` (smooth `650ms` ease when manually dragged `> 20 m` away or zoomed out, zero abrupt jumps).
- `src/world/CityWorld.ts` — Gated walking on `journeyState === 'CITY_WALK' && routeStatus === 'WALKING'`, added `restartWalkOnly()` (restarts route while preserving already unfolded buildings), handled `pose.atEnd` → `completeWalk()`, suppressed follow lerp during `map.isEasing()`, and published live navigation diagnostics immediately on transitions and `4 Hz` frames.
- `src/app/App.tsx` — Updated `handleToggleWalk`, `handleExploreCity`, `handleDemoStreet`, and `handleReplayUnfold` to drive `startWalk` / `pauseWalk` / `resumeWalk` / `smoothResumeFollow` cleanly.
- `src/debug/PerformanceHUD.tsx` — Added DEV HUD Navigation Diagnostics (`Route`, `Paused` / `Done`, `Dist`, `WP`, `Speed`, `Follow`, `Last` transition).
- `tests/unit/phase10_4PauseResume.test.ts` — Added 7 test cases covering all 8 required pause/resume/speed/camera/completion/landmark regression scenarios.

---

## 3. Live Browser Acceptance Verification (`http://localhost:5173/?debug=true`)

- **Console errors / failed network requests:** **0 / 0** (50 tracked requests)

| Step | Action / Condition | Route Status | Distance / Waypoint | Speed | Follow | Last Transition | Screenshot |
|---|---|---|---|---|---|---|---|
| **1–3** | Start via `Explorar Alcobaça` (`1×`), walk `5.0 s` | `WALKING` (`❚❚ Pausar passeio`) | **`9.0 / 282.4 m`** (`WP 2/10`) | `1.4 m/s` | `ON` | `WALKING (approach)` | [step_4_shot_1_walking_1x_before_pause.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_4_shot_1_walking_1x_before_pause.png) |
| **4** | Click `Pausar passeio`, wait `0.4 s + 3.0 s` | `PAUSED` (`▶ Continuar passeio`) | **`19.9 → 19.9 m`** *(frozen 3.0 s)* | `1.4 m/s` | `ON` | `PAUSED (user)` | [step_6_shot_1_paused_3s.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_6_shot_1_paused_3s.png) |
| **5** | Click `Continuar passeio` (`1×`), wait `3.5 s` | `WALKING` (`❚❚ Pausar passeio`) | **`25.8 / 282.4 m`** (`WP 3/10`) | `1.4 m/s` | `ON` | `WALKING (user)` | [step_6_shot_2_resumed_1x.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_6_shot_2_resumed_1x.png) |
| **6** | Switch to `4×`, Pause (`53.3 → 53.3 m`), Resume `2.5 s` | `WALKING` | **`63.9 / 282.4 m`** (`WP 3/10`) | `5.6 m/s` | `ON` | `WALKING (user)` | [step_8_shot_1_resumed_4x.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_8_shot_1_resumed_4x.png) |
| **7a** | Pause & manual canvas drag (`+160 px`) | `PAUSED` | **`113.9 / 282.4 m`** (`WP 4/10`) | `5.6 m/s` | `OFF` | `PAUSED (user)` | [step_10_shot_1_paused_camera_moved.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_10_shot_1_paused_camera_moved.png) |
| **7b** | Click `Continuar passeio` after drag, wait `2.5 s` | `WALKING` | **`131.9 / 282.4 m`** (`WP 4/10`) | `5.6 m/s` | **`ON`** | `WALKING (user)` | [step_10_shot_2_resumed_after_drag.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_10_shot_2_resumed_after_drag.png) |
| **8** | `Demo Street (1×)` → Pause (`3.9 → 3.9 m`) → Resume `2.5 s` | `WALKING` | **`5.5 / 282.4 m`** (`WP 1/10`) | `1.4 m/s` | `ON` | `WALKING (user)` | [step_12_shot_1_demo_street_resumed.png](file:///C:/Users/b550xe/.gemini/antigravity/brain/cf46f1fc-7d6a-4c92-9838-b66f8362ec97/browser_sandbox/screenshots/step_12_shot_1_demo_street_resumed.png) |

Both normal guided tours (`Explorar Alcobaça`) and `Demo Street (1×)` pause, remain stationary, and resume cleanly forward from their exact saved position with smooth camera following restored.

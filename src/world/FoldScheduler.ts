import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { ARTISAN_PROTOTYPE_OSM_ID } from '@/world/ArtisanHousePrototype';

export interface SchedulableActor {
  id: string;
  x: number;
  y: number;
  isLandmark?: boolean;
  applyProgress: (t: number, reducedMotion?: boolean) => void;
}

export interface FoldSchedulerStats {
  queuedFolds: number;
  activeFolds: number;
  openedCount: number;
  skippedFolds: number;
}

/**
 * Deterministic forward-cone unfolding scheduler.
 * - Caps simultaneous active animations (default 10) so frame rate stays silky.
 * - Supports a controlled introductory city-reveal wave on regional-to-city arrival.
 * - Reports queued / active / completed / skipped telemetry for ?debug=true HUD.
 */
export class FoldScheduler {
  readonly stateStore: UnfoldStateStore;
  private maxConcurrent: number;
  private activeIds = new Set<string>();
  private actors = new Map<string, SchedulableActor>();
  private introQueue: string[] = [];
  private introStaggerTimer = 0;
  private walkStaggerTimer = 0;

  constructor(stateStore: UnfoldStateStore, maxConcurrent = 10) {
    this.stateStore = stateStore;
    this.maxConcurrent = maxConcurrent;
  }

  registerActor(actor: SchedulableActor): void {
    this.actors.set(actor.id, actor);
    const progress = this.stateStore.getFeatureProgress(actor.id);
    if (progress > 0) {
      actor.applyProgress(progress, progress >= 1);
      if (this.stateStore.getFeatureStatus(actor.id) === 'unfolding') {
        this.activeIds.add(actor.id);
      }
    } else {
      actor.applyProgress(0, false);
    }
  }

  unregisterActor(id: string): void {
    this.actors.delete(id);
    this.activeIds.delete(id);
  }

  clearActors(): void {
    this.actors.clear();
    this.activeIds.clear();
    this.introQueue = [];
  }

  /**
   * Freezes an actor at an exact unfolding progress for visual inspection (e.g. 0.35 / 0.65 / 1.0).
   */
  setActorProgressStatic(id: string, progress: number): boolean {
    const actor = this.actors.get(id);
    if (!actor) return false;
    this.activeIds.delete(id);
    this.introQueue = this.introQueue.filter((q) => q !== id);
    const clamped = Math.max(0, Math.min(1, progress));
    if (clamped >= 1) {
      this.stateStore.markOpenImmediate(id);
    } else {
      this.stateStore.setProgress(id, clamped);
    }
    actor.applyProgress(clamped, false);
    return true;
  }

  /**
   * Resets a single actor to closed and immediately begins live unfolding from 0 -> 1.
   */
  restartSingleActorUnfold(id: string): boolean {
    const actor = this.actors.get(id);
    if (!actor) return false;
    this.activeIds.delete(id);
    this.stateStore.setProgress(id, 0);
    actor.applyProgress(0.01, false);
    this.activeIds.add(id);
    return true;
  }

  /**
   * Queue a controlled introductory wave of the nearest 8 visible buildings/trees
   * right ahead of the traveler when transitioning from regional map into city scale.
   */
  triggerIntroReveal(
    travelerX: number,
    travelerY: number,
    bearingDeg: number,
    maxIntroCount = 8
  ): number {
    const rad = (bearingDeg * Math.PI) / 180;
    const fwdX = Math.sin(rad);
    const fwdY = Math.cos(rad);

    const candidates: Array<{ id: string; score: number }> = [];
    for (const actor of this.actors.values()) {
      if (this.stateStore.getFeatureStatus(actor.id) !== 'closed') continue;
      const dx = actor.x - travelerX;
      const dy = actor.y - travelerY;
      const dist = Math.hypot(dx, dy);
      if (dist > 95) continue;
      const dot = dist > 0.1 ? (dx * fwdX + dy * fwdY) / dist : 1;
      if (dot < -0.1) continue;
      candidates.push({ id: actor.id, score: dist - dot * 20 });
    }

    candidates.sort((a, b) => a.score - b.score);
    this.introQueue = candidates.slice(0, maxIntroCount).map((c) => c.id);
    this.introStaggerTimer = 0;
    return this.introQueue.length;
  }

  /**
   * Step animations forward and trigger new unfolds within the forward proximity cone.
   */
  update(
    travelerX: number,
    travelerY: number,
    bearingDeg: number,
    dtSec: number,
    reducedMotion: boolean,
    cityRevealActive: boolean,
    isInView?: (x: number, y: number) => boolean
  ): FoldSchedulerStats {
    const durationSec = reducedMotion ? 0.16 : 2.45;

    // 1. Advance currently unfolding actors
    for (const id of Array.from(this.activeIds)) {
      const actor = this.actors.get(id);
      if (!actor) {
        this.activeIds.delete(id);
        continue;
      }
      const prev = this.stateStore.getFeatureProgress(id);
      const actorDuration =
        actor.isLandmark
          ? durationSec * 1.45
          : id === ARTISAN_PROTOTYPE_OSM_ID
            ? reducedMotion
              ? durationSec
              : 3.4
            : durationSec;
      const step = dtSec / actorDuration;
      const next = Math.min(1, prev + step);
      this.stateStore.setProgress(id, next);
      actor.applyProgress(next, reducedMotion);
      if (next >= 1) {
        this.activeIds.delete(id);
      }
    }

    if (!cityRevealActive) {
      // Queued folds cannot progress below city-reveal zoom, so they must not
      // report as pending work (which would keep the render loop spinning).
      return {
        queuedFolds: 0,
        activeFolds: this.activeIds.size,
        openedCount: this.stateStore.countOpened(),
        skippedFolds: 0,
      };
    }

    // 2. Drain introductory reveal queue with a gentle 240ms stagger
    if (this.introQueue.length > 0 && this.activeIds.size < this.maxConcurrent) {
      this.introStaggerTimer -= dtSec;
      if (this.introStaggerTimer <= 0) {
        const nextId = this.introQueue.shift()!;
        const actor = this.actors.get(nextId);
        if (actor && this.stateStore.startUnfolding(nextId)) {
          this.activeIds.add(nextId);
          if (reducedMotion) {
            this.stateStore.markOpenImmediate(nextId);
            actor.applyProgress(1, true);
            this.activeIds.delete(nextId);
          }
          this.introStaggerTimer = reducedMotion ? 0 : 0.24;
        }
      }
    }

    // 3. Trigger nearby closed actors prioritized by forward walking cone + frustum visibility
    const rad = (bearingDeg * Math.PI) / 180;
    const fwdX = Math.sin(rad);
    const fwdY = Math.cos(rad);

    const candidates: Array<{ actor: SchedulableActor; score: number }> = [];
    let skippedFolds = 0;

    for (const actor of this.actors.values()) {
      if (this.stateStore.getFeatureStatus(actor.id) !== 'closed') continue;

      const dx = actor.x - travelerX;
      const dy = actor.y - travelerY;
      const dist = Math.hypot(dx, dy);
      const triggerRadius = actor.isLandmark
        ? 145
        : actor.id.startsWith('osm_way_')
          ? 38
          : 34;
      if (dist > triggerRadius) continue;

      const dot = dist > 0.1 ? (dx * fwdX + dy * fwdY) / dist : 1;
      if (dot < -0.2 && dist > 22) {
        skippedFolds++;
        continue;
      }

      // Prevent foreground buildings from silently unfolding off-screen
      if (isInView && !actor.isLandmark && dist > 18 && !isInView(actor.x, actor.y)) {
        skippedFolds++;
        continue;
      }

      const forwardBonus = dot > 0 ? -dot * 18 : 14;
      candidates.push({ actor, score: dist + forwardBonus });
    }

    candidates.sort((a, b) => a.score - b.score);

    this.walkStaggerTimer = Math.max(0, this.walkStaggerTimer - dtSec);
    let startedNow = 0;
    for (const { actor } of candidates) {
      if (this.activeIds.size >= this.maxConcurrent) break;
      if (!reducedMotion && !actor.isLandmark && this.walkStaggerTimer > 0) {
        break;
      }
      if (this.stateStore.startUnfolding(actor.id)) {
        this.activeIds.add(actor.id);
        startedNow++;
        this.walkStaggerTimer = reducedMotion ? 0 : 0.26;
        if (reducedMotion) {
          this.stateStore.markOpenImmediate(actor.id);
          actor.applyProgress(1, true);
          this.activeIds.delete(actor.id);
        }
      }
    }

    const queuedFolds =
      this.introQueue.length + Math.max(0, candidates.length - startedNow);

    return {
      queuedFolds,
      activeFolds: this.activeIds.size,
      openedCount: this.stateStore.countOpened(),
      skippedFolds,
    };
  }

  /**
   * Immediately open buildings behind the traveler's starting position
   * so the street behind looks already unfolded while facades ahead lift up.
   */
  preOpenBehindStart(
    travelerX: number,
    travelerY: number,
    bearingDeg: number,
    radiusM = 34
  ): void {
    const rad = (bearingDeg * Math.PI) / 180;
    const fwdX = Math.sin(rad);
    const fwdY = Math.cos(rad);

    for (const actor of this.actors.values()) {
      if (actor.isLandmark) continue;
      const dx = actor.x - travelerX;
      const dy = actor.y - travelerY;
      const dist = Math.hypot(dx, dy);
      if (dist > radiusM) continue;
      const dot = dist > 0.1 ? (dx * fwdX + dy * fwdY) / dist : 0;
      if (dot < -0.15) {
        this.stateStore.markOpenImmediate(actor.id);
        actor.applyProgress(1, true);
      }
    }
  }
}

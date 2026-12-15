export type UnfoldStatus = 'closed' | 'unfolding' | 'open';

export type ChunkLifecycleState =
  | 'UNREQUESTED'
  | 'FETCHING'
  | 'READY_CLOSED'
  | 'UNFOLDING'
  | 'OPEN'
  | 'UNLOADED_OPEN';

/**
 * Logical unfold state store decoupled from Three.js GPU meshes.
 * Unloading a faraway chunk from VRAM NEVER erases visited/open building IDs.
 * When a chunk is revisited, previously opened buildings mount immediately in
 * their finished assembled state without replaying animations.
 */
export class UnfoldStateStore {
  private featureStates = new Map<string, UnfoldStatus>();
  private featureProgress = new Map<string, number>();
  private chunkStates = new Map<string, ChunkLifecycleState>();

  getFeatureStatus(id: string): UnfoldStatus {
    return this.featureStates.get(id) ?? 'closed';
  }

  getFeatureProgress(id: string): number {
    if (this.featureStates.get(id) === 'open') return 1;
    return this.featureProgress.get(id) ?? 0;
  }

  startUnfolding(id: string): boolean {
    const cur = this.getFeatureStatus(id);
    if (cur !== 'closed') return false;
    this.featureStates.set(id, 'unfolding');
    this.featureProgress.set(id, 0);
    return true;
  }

  setProgress(id: string, progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    this.featureProgress.set(id, clamped);
    if (clamped >= 1) {
      this.featureStates.set(id, 'open');
    } else if (clamped > 0 && this.getFeatureStatus(id) === 'closed') {
      this.featureStates.set(id, 'unfolding');
    }
  }

  markOpenImmediate(id: string): void {
    this.featureStates.set(id, 'open');
    this.featureProgress.set(id, 1);
  }

  /**
   * Explicit user-triggered replay only (never called on backtrack or reload).
   */
  resetAllForReplay(): void {
    this.featureStates.clear();
    this.featureProgress.clear();
    for (const [cid, st] of this.chunkStates.entries()) {
      if (st === 'OPEN' || st === 'UNFOLDING') {
        this.chunkStates.set(cid, 'READY_CLOSED');
      }
    }
  }

  getChunkState(chunkId: string): ChunkLifecycleState {
    return this.chunkStates.get(chunkId) ?? 'UNREQUESTED';
  }

  setChunkState(chunkId: string, state: ChunkLifecycleState): void {
    this.chunkStates.set(chunkId, state);
  }

  markChunkUnloaded(chunkId: string): void {
    const cur = this.getChunkState(chunkId);
    if (cur === 'OPEN' || cur === 'UNFOLDING') {
      this.chunkStates.set(chunkId, 'UNLOADED_OPEN');
    } else {
      this.chunkStates.set(chunkId, 'UNREQUESTED');
    }
  }

  countOpened(): number {
    let n = 0;
    for (const st of this.featureStates.values()) {
      if (st === 'open') n++;
    }
    return n;
  }

  countActiveUnfolding(): number {
    let n = 0;
    for (const st of this.featureStates.values()) {
      if (st === 'unfolding') n++;
    }
    return n;
  }

  hasAnyOpenedInIds(ids: string[]): boolean {
    return ids.some((id) => this.featureStates.get(id) === 'open');
  }
}

import os from 'node:os';

/**
 * Resource Guard for AI Studio HQ (12 GB RAM host; typical observed free RAM ~1.6-2.0 GB).
 * Enforces strict configurable concurrency and minimum free memory thresholds:
 *   - Heavy jobs (FFmpeg, Chrome CDP, Carousel headless Chrome, agy CLI): max 1, defer if free RAM < 900 MB
 *   - Light jobs (HTTP research, fact-check, JSON validation, scoring, caption prep): max 2
 * Deferred jobs stay PENDING and MUST NOT consume retry_count.
 */
export class ResourceGuard {
  constructor(opts = {}) {
    this.config = {
      heavyMax: Number(opts.heavyMax ?? process.env.HQ_HEAVY_MAX ?? 1),
      lightMax: Number(opts.lightMax ?? process.env.HQ_LIGHT_MAX ?? 2),
      minHeavyFreeRamMB: Number(opts.minHeavyFreeRamMB ?? process.env.HQ_MIN_HEAVY_RAM_MB ?? 900),
      minLightFreeRamMB: Number(opts.minLightFreeRamMB ?? process.env.HQ_MIN_LIGHT_RAM_MB ?? 260),
      maxPendingQueue: Number(opts.maxPendingQueue ?? process.env.HQ_MAX_PENDING_QUEUE ?? 60),
      heavyTimeoutMs: Number(opts.heavyTimeoutMs ?? 300_000),
      lightTimeoutMs: Number(opts.lightTimeoutMs ?? 60_000)
    };
    this._getFreeRamMB = typeof opts.getFreeRamMB === 'function'
      ? opts.getFreeRamMB
      : () => Math.round(os.freemem() / (1024 * 1024));
    this._getTotalRamMB = typeof opts.getTotalRamMB === 'function'
      ? opts.getTotalRamMB
      : () => Math.round(os.totalmem() / (1024 * 1024));

    this.activeHeavy = new Map(); // jobId -> { startedAt, label }
    this.activeLight = new Map(); // jobId -> { startedAt, label }
  }

  getFreeRamMB() {
    return this._getFreeRamMB();
  }

  getTotalRamMB() {
    return this._getTotalRamMB();
  }

  configure(patch = {}) {
    if (Number.isFinite(Number(patch.heavyMax)) && Number(patch.heavyMax) >= 1 && Number(patch.heavyMax) <= 2) {
      this.config.heavyMax = Number(patch.heavyMax);
    }
    if (Number.isFinite(Number(patch.lightMax)) && Number(patch.lightMax) >= 1 && Number(patch.lightMax) <= 4) {
      this.config.lightMax = Number(patch.lightMax);
    }
    if (Number.isFinite(Number(patch.minHeavyFreeRamMB)) && Number(patch.minHeavyFreeRamMB) >= 256) {
      this.config.minHeavyFreeRamMB = Number(patch.minHeavyFreeRamMB);
    }
    if (Number.isFinite(Number(patch.minLightFreeRamMB)) && Number(patch.minLightFreeRamMB) >= 128) {
      this.config.minLightFreeRamMB = Number(patch.minLightFreeRamMB);
    }
    return this.getSnapshot();
  }

  canRun(resourceClass = 'light') {
    const cls = resourceClass === 'heavy' ? 'heavy' : 'light';
    const freeRamMB = this.getFreeRamMB();

    if (cls === 'heavy') {
      if (this.activeHeavy.size >= this.config.heavyMax) {
        return {
          allowed: false,
          reason: 'HEAVY_SLOT_BUSY',
          detail: `Slot heavy penuh (${this.activeHeavy.size}/${this.config.heavyMax}).`,
          freeRamMB
        };
      }
      if (freeRamMB < this.config.minHeavyFreeRamMB) {
        return {
          allowed: false,
          reason: 'LOW_RAM',
          detail: `RAM bebas ${freeRamMB} MB di bawah batas heavy ${this.config.minHeavyFreeRamMB} MB — job ditunda aman.`,
          freeRamMB
        };
      }
      return { allowed: true, reason: 'OK', detail: 'Slot heavy & RAM aman.', freeRamMB };
    }

    if (this.activeLight.size >= this.config.lightMax) {
      return {
        allowed: false,
        reason: 'LIGHT_SLOT_BUSY',
        detail: `Slot light penuh (${this.activeLight.size}/${this.config.lightMax}).`,
        freeRamMB
      };
    }
    if (freeRamMB < this.config.minLightFreeRamMB) {
      return {
        allowed: false,
        reason: 'LOW_RAM',
        detail: `RAM bebas ${freeRamMB} MB di bawah batas light ${this.config.minLightFreeRamMB} MB.`,
        freeRamMB
      };
    }
    return { allowed: true, reason: 'OK', detail: 'Slot light & RAM aman.', freeRamMB };
  }

  acquire(jobId, resourceClass = 'light', label = '') {
    const check = this.canRun(resourceClass);
    if (!check.allowed) return { acquired: false, ...check };
    const map = resourceClass === 'heavy' ? this.activeHeavy : this.activeLight;
    map.set(jobId, { jobId, resourceClass, label, startedAt: new Date().toISOString() });
    return { acquired: true, ...check };
  }

  release(jobId) {
    const removedHeavy = this.activeHeavy.delete(jobId);
    const removedLight = this.activeLight.delete(jobId);
    return removedHeavy || removedLight;
  }

  getTimeoutMs(resourceClass = 'light') {
    return resourceClass === 'heavy' ? this.config.heavyTimeoutMs : this.config.lightTimeoutMs;
  }

  getSnapshot() {
    const freeRamMB = this.getFreeRamMB();
    const totalRamMB = this.getTotalRamMB();
    return {
      freeRamMB,
      totalRamMB,
      freeRamGB: Number((freeRamMB / 1024).toFixed(2)),
      heavyCapable: freeRamMB >= this.config.minHeavyFreeRamMB && this.activeHeavy.size < this.config.heavyMax,
      activeHeavy: this.activeHeavy.size,
      activeLight: this.activeLight.size,
      activeHeavyJobs: Array.from(this.activeHeavy.values()),
      activeLightJobs: Array.from(this.activeLight.values()),
      limits: { ...this.config },
      ts: new Date().toISOString()
    };
  }
}

export const resourceGuard = new ResourceGuard();

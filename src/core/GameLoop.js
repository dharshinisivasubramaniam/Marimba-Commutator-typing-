import { STAGE_CONFIG } from './config.js';

/**
 * Clamped requestAnimationFrame game loop with fixed-timestep accumulator
 * and lightweight FPS telemetry.
 */
export class GameLoop {
  /**
   * @param {object} options
   * @param {(fixedDt: number, elapsed: number) => void} options.onUpdate
   * @param {(alpha: number, elapsed: number) => void} options.onRender
   * @param {(metrics: { fps: number, frameTimeMs: number }) => void} [options.onMetrics]
   */
  constructor({ onUpdate, onRender, onMetrics = null }) {
    this._onUpdate = onUpdate;
    this._onRender = onRender;
    this._onMetrics = onMetrics;

    this._fixedDt = STAGE_CONFIG.fixedTimeStep;
    this._maxDelta = STAGE_CONFIG.maxFrameDelta;

    this._rafId = null;
    this._running = false;
    this._lastTimestamp = 0;
    this._accumulator = 0;
    this._elapsed = 0;

    // FPS measurement window
    this._fpsFrameCount = 0;
    this._fpsWindowElapsed = 0;
    this._currentFps = 60;

    this._tick = this._tick.bind(this);
  }

  /** @returns {boolean} */
  get isRunning() {
    return this._running;
  }

  /** @returns {number} */
  get fps() {
    return this._currentFps;
  }

  /** Start the animation loop if not already running. */
  start() {
    if (this._running) return;
    this._running = true;
    this._lastTimestamp = performance.now();
    this._accumulator = 0;
    this._rafId = requestAnimationFrame(this._tick);
  }

  /** Stop the animation loop and cancel any scheduled frame. */
  stop() {
    if (!this._running) return;
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  /**
   * Reset frame timing baseline (e.g. after returning from background tab).
   */
  resetClock() {
    this._lastTimestamp = performance.now();
    this._accumulator = 0;
  }

  /**
   * @param {number} timestamp
   */
  _tick(timestamp) {
    if (!this._running) return;

    const rawDelta = (timestamp - this._lastTimestamp) / 1000;
    this._lastTimestamp = timestamp;

    // Clamp delta to prevent spiral of death when tab regains focus
    const clampedDelta = Math.min(Math.max(rawDelta, 0), this._maxDelta);
    this._accumulator += clampedDelta;

    while (this._accumulator >= this._fixedDt) {
      this._elapsed += this._fixedDt;
      this._onUpdate(this._fixedDt, this._elapsed);
      this._accumulator -= this._fixedDt;
    }

    const alpha = this._accumulator / this._fixedDt;
    this._onRender(alpha, this._elapsed);

    this._updateMetrics(rawDelta);
    this._rafId = requestAnimationFrame(this._tick);
  }

  /**
   * @param {number} rawDelta
   */
  _updateMetrics(rawDelta) {
    this._fpsFrameCount += 1;
    this._fpsWindowElapsed += rawDelta;

    if (this._fpsWindowElapsed >= 0.5) {
      this._currentFps = Math.round(this._fpsFrameCount / this._fpsWindowElapsed);
      if (this._onMetrics) {
        this._onMetrics({
          fps: this._currentFps,
          frameTimeMs: (this._fpsWindowElapsed / this._fpsFrameCount) * 1000,
        });
      }
      this._fpsFrameCount = 0;
      this._fpsWindowElapsed = 0;
    }
  }
}

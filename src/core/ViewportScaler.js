import { STAGE_CONFIG } from './config.js';

/**
 * Maintains a centered, aspect-locked 16:9 canvas with crisp HiDPI rendering
 * and synchronized DOM overlay dimensions.
 */
export class ViewportScaler {
  /**
   * @param {object} options
   * @param {HTMLElement} options.container
   * @param {HTMLCanvasElement} options.canvas
   * @param {HTMLElement} options.overlayLayer
   * @param {(metrics: { scale: number, dpr: number, displayWidth: number, displayHeight: number }) => void} [options.onResize]
   */
  constructor({ container, canvas, overlayLayer, onResize = null }) {
    this._container = container;
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d', { alpha: false });
    this._overlayLayer = overlayLayer;
    this._onResize = onResize;

    this._logicalWidth = STAGE_CONFIG.logicalWidth;
    this._logicalHeight = STAGE_CONFIG.logicalHeight;

    this._scale = 1;
    this._dpr = 1;
    this._displayWidth = this._logicalWidth;
    this._displayHeight = this._logicalHeight;

    this._resizeObserver = null;
    this._handleWindowResize = this.resize.bind(this);
  }

  /** @returns {CanvasRenderingContext2D} */
  get context() {
    return this._ctx;
  }

  /** @returns {number} */
  get scale() {
    return this._scale;
  }

  /** @returns {number} */
  get dpr() {
    return this._dpr;
  }

  /** @returns {{ width: number, height: number }} */
  get logicalSize() {
    return {
      width: this._logicalWidth,
      height: this._logicalHeight,
    };
  }

  /** Attach resize listeners and perform initial sizing. */
  mount() {
    window.addEventListener('resize', this._handleWindowResize);

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(this._handleWindowResize);
      this._resizeObserver.observe(this._container);
    }

    this.resize();
  }

  /** Clean up resize listeners. */
  destroy() {
    window.removeEventListener('resize', this._handleWindowResize);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  /** Recompute CSS display bounds, HiDPI backing store, and canvas transform. */
  resize() {
    const rect = this._container.getBoundingClientRect();
    const availWidth = Math.max(rect.width, 320);
    const availHeight = Math.max(rect.height, 180);

    // Subtle viewport margin so the framed stage breathes on desktop and fills neatly on small screens
    const padding = availWidth < 640 ? 8 : 24;
    const boundedWidth = Math.max(availWidth - padding * 2, 240);
    const boundedHeight = Math.max(availHeight - padding * 2, 135);

    const scale = Math.min(
      boundedWidth / this._logicalWidth,
      boundedHeight / this._logicalHeight
    );

    const displayWidth = Math.floor(this._logicalWidth * scale);
    const displayHeight = Math.floor(this._logicalHeight * scale);
    const dpr = Math.min(window.devicePixelRatio || 1, STAGE_CONFIG.maxDevicePixelRatio);

    this._scale = scale;
    this._dpr = dpr;
    this._displayWidth = displayWidth;
    this._displayHeight = displayHeight;

    // Backing store pixel dimensions
    this._canvas.width = Math.round(displayWidth * dpr);
    this._canvas.height = Math.round(displayHeight * dpr);

    // CSS display size
    this._canvas.style.width = `${displayWidth}px`;
    this._canvas.style.height = `${displayHeight}px`;

    // Match overlay layer exactly to canvas rectangle
    const offsetLeft = Math.floor((availWidth - displayWidth) / 2);
    const offsetTop = Math.floor((availHeight - displayHeight) / 2);
    this._overlayLayer.style.width = `${displayWidth}px`;
    this._overlayLayer.style.height = `${displayHeight}px`;
    this._overlayLayer.style.left = `${offsetLeft}px`;
    this._overlayLayer.style.top = `${offsetTop}px`;

    this.resetTransform();

    if (this._onResize) {
      this._onResize({
        scale: this._scale,
        dpr: this._dpr,
        displayWidth: this._displayWidth,
        displayHeight: this._displayHeight,
      });
    }
  }

  /**
   * Reset canvas transform so all drawing uses 1280x720 logical coordinates.
   */
  resetTransform() {
    const pixelRatioX = this._canvas.width / this._logicalWidth;
    const pixelRatioY = this._canvas.height / this._logicalHeight;
    this._ctx.setTransform(pixelRatioX, 0, 0, pixelRatioY, 0, 0);
  }

  /**
   * Convert client pointer coordinates into 1280x720 logical stage coordinates.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{ x: number, y: number, inside: boolean }}
   */
  screenToLogical(clientX, clientY) {
    const rect = this._canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * this._logicalWidth;
    const y = ((clientY - rect.top) / rect.height) * this._logicalHeight;
    const inside = x >= 0 && x <= this._logicalWidth && y >= 0 && y <= this._logicalHeight;
    return { x, y, inside };
  }
}

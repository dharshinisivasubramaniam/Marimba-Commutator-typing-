import { GAME_STATES } from '../core/config.js';

/**
 * Settings overlay state: remembers the origin state so closing returns cleanly.
 */
export class SettingsState {
  constructor() {
    this._returnState = GAME_STATES.TITLE;
    this._ambientElapsed = 0;
  }

  /** @returns {string} */
  get returnState() {
    return this._returnState;
  }

  /**
   * @param {object} context
   * @param {{ from: string | null, payload?: { returnTo?: string } }} info
   */
  onEnter(context, { from, payload }) {
    this._returnState = (payload && payload.returnTo) || from || GAME_STATES.TITLE;
    this._ambientElapsed = this._returnState === GAME_STATES.PAUSED
      ? (context.stageElapsed || 0)
      : (context.ambientElapsed || 0);
    context.ui.syncForState(GAME_STATES.SETTINGS);
  }

  /**
   * @param {number} dt
   * @param {number} _elapsed
   * @param {object} context
   */
  update(dt, _elapsed, context) {
    if (this._returnState === GAME_STATES.PAUSED || !context.settings.ambientMotion) {
      return;
    }
    this._ambientElapsed += dt;
    context.ambientElapsed = this._ambientElapsed;
    context.renderer.update(dt);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} _alpha
   * @param {number} _elapsed
   * @param {object} context
   */
  render(ctx, _alpha, _elapsed, context) {
    context.renderer.render(ctx, {
      elapsed: this._ambientElapsed,
      showStageGrid: context.settings.showStageGrid,
      showStagePrompt: false,
      dimAmount: 0.46,
    });
  }
}

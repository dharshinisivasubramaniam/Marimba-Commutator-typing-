import { GAME_STATES } from '../core/config.js';

/**
 * Settings overlay state: remembers the origin state so closing returns cleanly.
 */
export class SettingsState {
  constructor() {
    this._returnState = GAME_STATES.TITLE;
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
    context.ui.syncForState(GAME_STATES.SETTINGS);
  }

  update() {
    // No simulation updates while configuring settings.
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} _alpha
   * @param {number} elapsed
   * @param {object} context
   */
  render(ctx, _alpha, elapsed, context) {
    context.renderer.render(ctx, {
      elapsed,
      ambientMotion: context.settings.ambientMotion,
      showStageGrid: context.settings.showStageGrid,
      showStagePrompt: false,
      dimAmount: 0.46,
    });
  }
}

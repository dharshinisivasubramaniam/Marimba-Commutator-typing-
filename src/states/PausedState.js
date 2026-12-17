/**
 * Paused intermission state: suspends stage simulation and dims the amphitheater.
 */
export class PausedState {
  constructor() {
    this._frozenElapsed = 0;
  }

  /**
   * @param {object} context
   */
  onEnter(context) {
    this._frozenElapsed = context.stageElapsed || 0;
    context.ui.syncForState('PAUSED');
  }

  update() {
    // Stage progression remains suspended while paused.
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} _alpha
   * @param {number} _elapsed
   * @param {object} context
   */
  render(ctx, _alpha, _elapsed, context) {
    context.renderer.render(ctx, {
      elapsed: this._frozenElapsed,
      ambientMotion: false,
      showStageGrid: context.settings.showStageGrid,
      showStagePrompt: false,
      dimAmount: 0.42,
    });
  }
}

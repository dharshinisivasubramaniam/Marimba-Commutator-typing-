/**
 * Active stage shell state (no gameplay mechanics implemented yet).
 */
export class PlayingState {
  constructor() {
    this._stageElapsed = 0;
  }

  /**
   * @param {object} context
   * @param {{ from: string | null }} info
   */
  onEnter(context, { from }) {
    if (from === 'TITLE') {
      this._stageElapsed = 0;
      context.stageElapsed = 0;
    }
    context.ui.syncForState('PLAYING');
  }

  /**
   * @param {number} dt
   * @param {number} _elapsed
   * @param {object} context
   */
  update(dt, _elapsed, context) {
    if (!context.settings.ambientMotion) return;
    this._stageElapsed += dt;
    context.stageElapsed = this._stageElapsed;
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
      elapsed: this._stageElapsed,
      showStageGrid: context.settings.showStageGrid,
      showStagePrompt: true,
      dimAmount: 0,
    });
  }
}

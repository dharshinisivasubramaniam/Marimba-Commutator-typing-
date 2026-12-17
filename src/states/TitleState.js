/**
 * Title screen state: animates the ambient amphitheater environment behind the hero menu.
 */
export class TitleState {
  constructor() {
    this._ambientElapsed = 0;
  }

  /**
   * @param {object} context
   */
  onEnter(context) {
    this._ambientElapsed = context.ambientElapsed || 0;
    context.ui.syncForState('TITLE');
  }

  /**
   * @param {number} dt
   * @param {number} _elapsed
   * @param {object} context
   */
  update(dt, _elapsed, context) {
    if (!context.settings.ambientMotion) return;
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
      dimAmount: 0.14,
    });
  }
}

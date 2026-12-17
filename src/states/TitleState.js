/**
 * Title screen state: renders the ambient amphitheater stage behind the hero menu.
 */
export class TitleState {
  /**
   * @param {object} context
   */
  onEnter(context) {
    context.ui.syncForState('TITLE');
  }

  update() {
    // Ambient stage motion is driven by elapsed loop time until gameplay is added.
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
      dimAmount: 0.14,
    });
  }
}

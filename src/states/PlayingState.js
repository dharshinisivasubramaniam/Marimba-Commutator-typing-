/**
 * Active interactive stage state: connects pointer drag/click hit-testing
 * to mallet-pitch nodes, charged nodes, electrical rails, and rotor objects.
 */
export class PlayingState {
  constructor() {
    this._stageElapsed = 0;
    this._boundContext = null;

    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerLeave = this._onPointerLeave.bind(this);
    this._onContextMenu = this._onContextMenu.bind(this);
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

    this._boundContext = context;
    const canvas = context.canvas;
    if (canvas) {
      canvas.addEventListener('pointermove', this._onPointerMove);
      canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointerup', this._onPointerUp);
      canvas.addEventListener('pointerleave', this._onPointerLeave);
      canvas.addEventListener('contextmenu', this._onContextMenu);
    }

    context.ui.syncForState('PLAYING');
  }

  /**
   * @param {object} context
   */
  onExit(context) {
    const canvas = context.canvas;
    if (canvas) {
      canvas.removeEventListener('pointermove', this._onPointerMove);
      canvas.removeEventListener('pointerdown', this._onPointerDown);
      canvas.removeEventListener('pointerleave', this._onPointerLeave);
      canvas.removeEventListener('contextmenu', this._onContextMenu);
      canvas.style.cursor = 'default';
    }
    window.removeEventListener('pointerup', this._onPointerUp);
    context.renderer.entityController.clearInteractionState();
    this._boundContext = null;
  }

  /**
   * @param {number} dt
   * @param {number} _elapsed
   * @param {object} context
   */
  update(dt, _elapsed, context) {
    if (!context.settings.ambientMotion) {
      context.renderer.entityController.update(dt);
      return;
    }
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

  _onPointerMove(event) {
    if (!this._boundContext) return;
    const { scaler, renderer, canvas } = this._boundContext;
    const pos = scaler.screenToLogical(event.clientX, event.clientY);
    if (!pos.inside) {
      renderer.entityController.clearHover();
      canvas.style.cursor = 'default';
      return;
    }

    const result = renderer.entityController.handlePointerMove(pos.x, pos.y);
    canvas.style.cursor = result.cursor;
  }

  _onPointerDown(event) {
    if (!this._boundContext) return;
    const { scaler, renderer } = this._boundContext;
    const pos = scaler.screenToLogical(event.clientX, event.clientY);
    if (!pos.inside) return;

    renderer.entityController.handlePointerDown(pos.x, pos.y, {
      shiftKey: event.shiftKey,
      button: event.button,
    });
  }

  _onPointerUp(event) {
    if (!this._boundContext) return;
    const { scaler, renderer } = this._boundContext;
    const pos = scaler.screenToLogical(event.clientX, event.clientY);
    renderer.entityController.handlePointerUp(pos.x, pos.y);
  }

  _onPointerLeave() {
    if (!this._boundContext) return;
    this._boundContext.renderer.entityController.clearHover();
    this._boundContext.canvas.style.cursor = 'default';
  }

  _onContextMenu(event) {
    event.preventDefault();
  }
}

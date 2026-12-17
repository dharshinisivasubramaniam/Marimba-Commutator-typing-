/**
 * Finite state machine managing game screens and lifecycle hooks.
 */
export class StateManager {
  /**
   * @param {object} context Shared application context passed to states.
   */
  constructor(context) {
    this._context = context;
    this._states = new Map();
    this._currentName = null;
    this._currentState = null;
    this._previousName = null;
    this._listeners = new Set();
  }

  /** @returns {string | null} */
  get currentName() {
    return this._currentName;
  }

  /** @returns {string | null} */
  get previousName() {
    return this._previousName;
  }

  /**
   * Register a named state instance.
   * @param {string} name
   * @param {object} stateInstance
   */
  register(name, stateInstance) {
    this._states.set(name, stateInstance);
  }

  /**
   * Subscribe to state transition events.
   * @param {(detail: { from: string | null, to: string, payload?: unknown }) => void} listener
   * @returns {() => void} Unsubscribe callback
   */
  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /**
   * Transition to a registered state.
   * @param {string} nextName
   * @param {unknown} [payload]
   */
  transition(nextName, payload = undefined) {
    if (!this._states.has(nextName)) {
      throw new Error(`StateManager: unknown state "${nextName}"`);
    }

    if (this._currentName === nextName) {
      return;
    }

    const fromName = this._currentName;
    const prevState = this._currentState;

    if (prevState && typeof prevState.onExit === 'function') {
      prevState.onExit(this._context, nextName);
    }

    this._previousName = fromName;
    this._currentName = nextName;
    this._currentState = this._states.get(nextName);

    if (typeof this._currentState.onEnter === 'function') {
      this._currentState.onEnter(this._context, { from: fromName, payload });
    }

    for (const listener of this._listeners) {
      listener({ from: fromName, to: nextName, payload });
    }
  }

  /**
   * Forward fixed-timestep update to the active state.
   * @param {number} dt
   * @param {number} elapsed
   */
  update(dt, elapsed) {
    if (this._currentState && typeof this._currentState.update === 'function') {
      this._currentState.update(dt, elapsed, this._context);
    }
  }

  /**
   * Forward render pass to the active state.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} alpha
   * @param {number} elapsed
   */
  render(ctx, alpha, elapsed) {
    if (this._currentState && typeof this._currentState.render === 'function') {
      this._currentState.render(ctx, alpha, elapsed, this._context);
    }
  }
}

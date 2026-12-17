import { GAME_STATES } from '../core/config.js';

/**
 * Coordinates DOM overlay screens, HUD controls, settings toggles, and keyboard shortcuts.
 */
export class UIController {
  /**
   * @param {object} options
   * @param {import('../core/StateManager.js').StateManager} options.stateManager
   * @param {import('../states/SettingsState.js').SettingsState} options.settingsState
   * @param {{ ambientMotion: boolean, showStageGrid: boolean, showTelemetry: boolean }} options.settings
   */
  constructor({ stateManager, settingsState, settings }) {
    this._stateManager = stateManager;
    this._settingsState = settingsState;
    this._settings = settings;

    this._latestFps = 60;
    this._latestScale = 1;
    this._latestDpr = 1;

    this._el = {
      hudBar: document.getElementById('hud-bar'),
      hudStateBadge: document.getElementById('hud-state-badge'),
      btnGridToggle: document.getElementById('btn-grid-toggle'),
      btnPause: document.getElementById('btn-pause'),

      screenTitle: document.getElementById('screen-title'),
      btnEnterStage: document.getElementById('btn-enter-stage'),
      btnOpenSettings: document.getElementById('btn-open-settings'),
      titleScaleReadout: document.getElementById('title-scale-readout'),

      screenPause: document.getElementById('screen-pause'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseSettings: document.getElementById('btn-pause-settings'),
      btnReturnTitle: document.getElementById('btn-return-title'),

      screenSettings: document.getElementById('screen-settings'),
      toggleAmbientMotion: document.getElementById('toggle-ambient-motion'),
      toggleStageGrid: document.getElementById('toggle-stage-grid'),
      toggleTelemetry: document.getElementById('toggle-telemetry'),
      btnCloseSettings: document.getElementById('btn-close-settings'),

      telemetryPill: document.getElementById('telemetry-pill'),
      telemetryText: document.getElementById('telemetry-text'),
    };

    this._handleKeyDown = this._handleKeyDown.bind(this);
  }

  /** Bind DOM event listeners and sync initial UI control states. */
  mount() {
    this._el.btnEnterStage.addEventListener('click', () => {
      this._stateManager.transition(GAME_STATES.PLAYING);
    });

    this._el.btnOpenSettings.addEventListener('click', () => {
      this._stateManager.transition(GAME_STATES.SETTINGS, { returnTo: GAME_STATES.TITLE });
    });

    this._el.btnPause.addEventListener('click', () => {
      this._stateManager.transition(GAME_STATES.PAUSED);
    });

    this._el.btnResume.addEventListener('click', () => {
      this._stateManager.transition(GAME_STATES.PLAYING);
    });

    this._el.btnPauseSettings.addEventListener('click', () => {
      this._stateManager.transition(GAME_STATES.SETTINGS, { returnTo: GAME_STATES.PAUSED });
    });

    this._el.btnReturnTitle.addEventListener('click', () => {
      this._stateManager.transition(GAME_STATES.TITLE);
    });

    this._el.btnCloseSettings.addEventListener('click', () => {
      this._stateManager.transition(this._settingsState.returnState);
    });

    this._el.btnGridToggle.addEventListener('click', () => {
      this._setStageGrid(!this._settings.showStageGrid);
    });

    this._el.toggleAmbientMotion.addEventListener('change', (event) => {
      this._settings.ambientMotion = event.target.checked;
    });

    this._el.toggleStageGrid.addEventListener('change', (event) => {
      this._setStageGrid(event.target.checked);
    });

    this._el.toggleTelemetry.addEventListener('change', (event) => {
      this._settings.showTelemetry = event.target.checked;
      this._syncTelemetryVisibility();
      this._renderTelemetry();
    });

    window.addEventListener('keydown', this._handleKeyDown);
    this._syncSettingsControls();
  }

  /** Remove global listeners. */
  destroy() {
    window.removeEventListener('keydown', this._handleKeyDown);
  }

  /**
   * Synchronize visible overlays and HUD state for the active game state.
   * @param {string} stateName
   */
  syncForState(stateName) {
    const { screenTitle, screenPause, screenSettings, hudBar, hudStateBadge } = this._el;

    screenTitle.classList.toggle('is-hidden', stateName !== GAME_STATES.TITLE);
    screenPause.classList.toggle('is-hidden', stateName !== GAME_STATES.PAUSED);
    screenSettings.classList.toggle('is-hidden', stateName !== GAME_STATES.SETTINGS);
    hudBar.classList.toggle('is-hidden', stateName !== GAME_STATES.PLAYING);

    if (stateName === GAME_STATES.PLAYING) {
      hudStateBadge.textContent = 'Stage Ready';
    }
  }

  /**
   * Update viewport scale indicators across UI elements.
   * @param {{ scale: number, dpr: number }} metrics
   */
  updateScaleMetrics({ scale, dpr }) {
    this._latestScale = scale;
    this._latestDpr = dpr;
    const pct = Math.round(scale * 100);
    this._el.titleScaleReadout.textContent = `Scale: ${pct}% (${dpr.toFixed(1)}x DPR)`;
    this._renderTelemetry();
  }

  /**
   * Update live loop FPS telemetry.
   * @param {{ fps: number }} metrics
   */
  updateLoopMetrics({ fps }) {
    this._latestFps = fps;
    this._renderTelemetry();
  }

  _setStageGrid(enabled) {
    this._settings.showStageGrid = enabled;
    this._el.toggleStageGrid.checked = enabled;
    this._el.btnGridToggle.setAttribute('aria-pressed', String(enabled));
  }

  _syncSettingsControls() {
    this._el.toggleAmbientMotion.checked = this._settings.ambientMotion;
    this._setStageGrid(this._settings.showStageGrid);
    this._el.toggleTelemetry.checked = this._settings.showTelemetry;
    this._syncTelemetryVisibility();
  }

  _syncTelemetryVisibility() {
    this._el.telemetryPill.classList.toggle('is-hidden', !this._settings.showTelemetry);
  }

  _renderTelemetry() {
    if (!this._settings.showTelemetry) return;
    this._el.telemetryText.textContent =
      `${this._latestFps} FPS · ${this._latestScale.toFixed(2)}x · DPR ${this._latestDpr.toFixed(1)}`;
  }

  /**
   * @param {KeyboardEvent} event
   */
  _handleKeyDown(event) {
    if (event.repeat) return;

    const current = this._stateManager.currentName;
    const key = event.key.toLowerCase();

    if (key === 'escape' || key === 'p') {
      if (current === GAME_STATES.PLAYING) {
        this._stateManager.transition(GAME_STATES.PAUSED);
      } else if (current === GAME_STATES.PAUSED) {
        this._stateManager.transition(GAME_STATES.PLAYING);
      } else if (current === GAME_STATES.SETTINGS && key === 'escape') {
        this._stateManager.transition(this._settingsState.returnState);
      }
      return;
    }

    if (key === 'g' && current !== GAME_STATES.SETTINGS) {
      this._setStageGrid(!this._settings.showStageGrid);
    }
  }
}

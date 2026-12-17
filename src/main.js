import { DEFAULT_SETTINGS, GAME_STATES } from './core/config.js';
import { GameLoop } from './core/GameLoop.js';
import { StateManager } from './core/StateManager.js';
import { ViewportScaler } from './core/ViewportScaler.js';
import { AmphitheaterRenderer } from './render/AmphitheaterRenderer.js';
import { PausedState } from './states/PausedState.js';
import { PlayingState } from './states/PlayingState.js';
import { SettingsState } from './states/SettingsState.js';
import { TitleState } from './states/TitleState.js';
import { UIController } from './ui/UIController.js';

/**
 * Bootstrap the single-screen Percussion Amphitheater canvas application.
 */
function bootstrap() {
  const stageFrame = document.getElementById('stage-frame');
  const canvas = document.getElementById('game-canvas');
  const uiLayer = document.getElementById('ui-layer');

  const settings = { ...DEFAULT_SETTINGS };
  const renderer = new AmphitheaterRenderer();

  let uiController = null;

  const scaler = new ViewportScaler({
    container: stageFrame,
    canvas,
    overlayLayer: uiLayer,
    onResize: (metrics) => {
      if (uiController) {
        uiController.updateScaleMetrics(metrics);
      }
    },
  });

  const appContext = {
    canvas,
    scaler,
    renderer,
    settings,
    stageElapsed: 0,
    ui: null,
  };

  const stateManager = new StateManager(appContext);
  const titleState = new TitleState();
  const playingState = new PlayingState();
  const pausedState = new PausedState();
  const settingsState = new SettingsState();

  stateManager.register(GAME_STATES.TITLE, titleState);
  stateManager.register(GAME_STATES.PLAYING, playingState);
  stateManager.register(GAME_STATES.PAUSED, pausedState);
  stateManager.register(GAME_STATES.SETTINGS, settingsState);

  uiController = new UIController({
    stateManager,
    settingsState,
    settings,
  });
  appContext.ui = uiController;

  const gameLoop = new GameLoop({
    onUpdate: (dt, elapsed) => {
      stateManager.update(dt, elapsed);
    },
    onRender: (alpha, elapsed) => {
      scaler.resetTransform();
      stateManager.render(scaler.context, alpha, elapsed);
    },
    onMetrics: (metrics) => {
      uiController.updateLoopMetrics(metrics);
    },
  });

  // Mount systems and enter initial screen
  uiController.mount();
  scaler.mount();
  stateManager.transition(GAME_STATES.TITLE);
  gameLoop.start();

  // Prevent large delta spikes when switching browser tabs
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      gameLoop.resetClock();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}

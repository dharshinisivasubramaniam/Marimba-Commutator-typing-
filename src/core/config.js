/**
 * Centralized stage configuration, theme palette, and state identifiers.
 */

export const STAGE_CONFIG = Object.freeze({
  logicalWidth: 1280,
  logicalHeight: 720,
  aspectRatio: 16 / 9,
  maxDevicePixelRatio: 2.5,
  fixedTimeStep: 1 / 60,
  maxFrameDelta: 0.1,
});

export const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  SETTINGS: 'SETTINGS',
});

export const THEME = Object.freeze({
  skyTop: '#130e0c',
  skyHorizon: '#2b1d16',
  stoneTierDark: '#1f1714',
  stoneTierMid: '#2a1f1a',
  stoneTierLight: '#372922',
  stoneRim: 'rgba(226, 184, 122, 0.16)',
  stageFloorTop: '#4a261b',
  stageFloorBottom: '#26120c',
  stageApron: '#5b3021',
  brass: '#e2b87a',
  brassSoft: 'rgba(226, 184, 122, 0.28)',
  amberGlow: 'rgba(218, 138, 66, 0.18)',
  spotlightCore: 'rgba(255, 224, 178, 0.14)',
  textMuted: 'rgba(246, 239, 230, 0.55)',
});

export const DEFAULT_SETTINGS = Object.freeze({
  ambientMotion: true,
  showStageGrid: false,
  showTelemetry: false,
});

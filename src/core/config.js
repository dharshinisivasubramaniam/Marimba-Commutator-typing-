/**
 * Centralized stage configuration, dark amphitheater theme palette,
 * stage geometry anchors, and state identifiers.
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

export const AMPHITHEATER_LAYOUT = Object.freeze({
  centerX: 640,
  focalY: 468,
  tierCount: 6,
  tierBaseRx: 295,
  tierStepRx: 54,
  tierAspect: 0.56,
  stageRx: 268,
  stageRy: 126,
  commutatorRx: 146,
  commutatorPerspectiveY: 0.52,
  leftDynamo: Object.freeze({ x: 168, y: 526, radius: 66 }),
  rightDynamo: Object.freeze({ x: 1112, y: 526, radius: 66 }),
});

export const THEME = Object.freeze({
  // Deep nocturnal atmospheric backdrop
  skyTop: '#07090f',
  skyMid: '#0e111a',
  skyHorizon: '#1a1518',
  floorVoid: '#080709',

  // Dark basalt / slate amphitheater tiers
  stoneTierDark: '#12141c',
  stoneTierMid: '#181a24',
  stoneTierLight: '#21222e',
  stoneRim: 'rgba(214, 174, 118, 0.14)',
  stoneRimCool: 'rgba(116, 172, 204, 0.12)',

  // Stage rosewood & dark bronze
  stageFloorTop: '#2c1915',
  stageFloorMid: '#1d100e',
  stageFloorBottom: '#110908',
  stageApron: '#3b211b',

  // Mechanical brass, copper & electric accents
  brass: '#e2b87a',
  brassDark: '#7a5a32',
  brassSoft: 'rgba(226, 184, 122, 0.28)',
  copper: '#c97a4b',
  copperDark: '#693920',
  steelDark: '#1c222d',
  steelMid: '#2d3646',

  // Electric rails & node glow
  railBase: '#273847',
  railCopper: '#8b5736',
  electricCyan: '#6ee7f9',
  electricCyanSoft: 'rgba(110, 231, 249, 0.26)',
  amberGlow: 'rgba(226, 154, 78, 0.22)',
  spotlightCore: 'rgba(255, 224, 178, 0.12)',
  textMuted: 'rgba(246, 239, 230, 0.56)',
});

export const DEFAULT_SETTINGS = Object.freeze({
  ambientMotion: true,
  showStageGrid: false,
  showTelemetry: false,
});

import { AMPHITHEATER_LAYOUT, STAGE_CONFIG, THEME } from '../core/config.js';
import { StageEntityController } from '../entities/StageEntityController.js';
import { ElectricalNetwork } from './ElectricalNetwork.js';
import { LightingAndVfx } from './LightingAndVfx.js';
import { MechanicalRotors } from './MechanicalRotors.js';

/**
 * Renders the dark Percussion Amphitheater backdrop, architectural seating tiers,
 * rosewood stage platform, electrical rail network, mechanical rotors, mallet nodes, and VFX.
 */
export class AmphitheaterRenderer {
  constructor() {
    this._width = STAGE_CONFIG.logicalWidth;
    this._height = STAGE_CONFIG.logicalHeight;
    this._centerX = AMPHITHEATER_LAYOUT.centerX;
    this._focalY = AMPHITHEATER_LAYOUT.focalY;

    this._electricalNetwork = new ElectricalNetwork();
    this._mechanicalRotors = new MechanicalRotors();
    this._vfx = new LightingAndVfx({
      electricalNetwork: this._electricalNetwork,
      mechanicalRotors: this._mechanicalRotors,
    });
    this._entityController = new StageEntityController({
      electricalNetwork: this._electricalNetwork,
      mechanicalRotors: this._mechanicalRotors,
      vfx: this._vfx,
    });
  }

  /** @returns {StageEntityController} Interactive entity controller for stage hit-testing. */
  get entityController() {
    return this._entityController;
  }

  /**
   * Advance stateful lighting, entity states, and ambient VFX animations.
   * @param {number} dt
   */
  update(dt) {
    this._electricalNetwork.update(dt);
    this._mechanicalRotors.update(dt);
    this._entityController.update(dt);
    this._vfx.update(dt);
  }

  /**
   * Draw the amphitheater scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} options
   * @param {number} options.elapsed Total elapsed animation seconds
   * @param {boolean} options.showStageGrid Whether to render architectural alignment grid
   * @param {boolean} options.showStagePrompt Whether to show the stage-ready footer cue
   * @param {number} [options.dimAmount] Optional backdrop dim amount (0..1)
   */
  render(ctx, {
    elapsed,
    showStageGrid = false,
    showStagePrompt = false,
    dimAmount = 0,
  }) {
    const phase = elapsed;

    this._drawDarkSkyAndAtmosphere(ctx, phase);
    this._drawColonnadeArch(ctx);
    this._drawAmphitheaterTiers(ctx);
    this._drawStagePlatform(ctx, phase);
    this._drawForegroundParapet(ctx);

    this._electricalNetwork.render(ctx, phase, showStageGrid);
    this._entityController.renderConnections(ctx, phase);
    this._vfx.renderStageEffects(ctx, phase);
    this._mechanicalRotors.render(ctx, phase, showStageGrid);
    this._entityController.renderMalletNodes(ctx, phase, showStageGrid);
    this._vfx.renderAtmosphereAndLighting(ctx, phase);
    this._entityController.renderOverlayFeedback(ctx, showStagePrompt);

    if (showStagePrompt) {
      this._drawStageReadyCue(ctx, phase);
    }

    if (showStageGrid) {
      this._drawArchitecturalGrid(ctx);
    }

    if (dimAmount > 0) {
      ctx.fillStyle = `rgba(6, 7, 11, ${dimAmount})`;
      ctx.fillRect(0, 0, this._width, this._height);
    }
  }

  _drawDarkSkyAndAtmosphere(ctx, phase) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this._height);
    skyGrad.addColorStop(0, THEME.skyTop);
    skyGrad.addColorStop(0.52, THEME.skyMid);
    skyGrad.addColorStop(0.8, THEME.skyHorizon);
    skyGrad.addColorStop(1, THEME.floorVoid);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this._width, this._height);

    // Subtle cool nocturnal upper atmosphere glow
    const upperGlow = ctx.createRadialGradient(
      this._centerX,
      120,
      30,
      this._centerX,
      160,
      640
    );
    upperGlow.addColorStop(0, 'rgba(72, 116, 152, 0.12)');
    upperGlow.addColorStop(0.6, 'rgba(26, 40, 62, 0.06)');
    upperGlow.addColorStop(1, 'rgba(7, 9, 15, 0)');
    ctx.fillStyle = upperGlow;
    ctx.fillRect(0, 0, this._width, this._height);

    // Warm horizon acoustic aura behind the colonnade & stage
    const pulse = 1 + Math.sin(phase * 0.65) * 0.03;
    const aura = ctx.createRadialGradient(
      this._centerX,
      this._focalY - 90,
      40,
      this._centerX,
      this._focalY - 70,
      520 * pulse
    );
    aura.addColorStop(0, 'rgba(218, 138, 66, 0.18)');
    aura.addColorStop(0.5, 'rgba(110, 56, 36, 0.08)');
    aura.addColorStop(1, 'rgba(7, 9, 15, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, this._width, this._height);
  }

  _drawColonnadeArch(ctx) {
    const cx = this._centerX;
    const cy = this._focalY;
    const { tierBaseRx, tierCount, tierStepRx, tierAspect } = AMPHITHEATER_LAYOUT;
    const outerRx = tierBaseRx + (tierCount - 1) * tierStepRx + 26;
    const outerRy = outerRx * tierAspect;
    const pillarCount = 15;

    ctx.save();

    // Outer amphitheater cornice arc
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, outerRx, outerRy, 0, Math.PI * 1.07, Math.PI * 1.93);
    ctx.stroke();

    // Distant colonnade pillars along the upper rim
    for (let i = 0; i < pillarCount; i += 1) {
      const t = i / (pillarCount - 1);
      const angle = Math.PI * (1.1 + t * 0.8);
      const px = cx + Math.cos(angle) * (outerRx - 6);
      const py = cy + Math.sin(angle) * (outerRy - 4);

      const pillarGrad = ctx.createLinearGradient(px - 8, py - 54, px + 8, py);
      pillarGrad.addColorStop(0, '#1e222e');
      pillarGrad.addColorStop(1, '#101219');

      ctx.fillStyle = pillarGrad;
      ctx.fillRect(px - 7, py - 52, 14, 54);

      // Pillar capital accent
      ctx.fillStyle = 'rgba(226, 184, 122, 0.22)';
      ctx.fillRect(px - 10, py - 55, 20, 3.5);
    }

    // Upper architrave lintel connecting the colonnade
    ctx.strokeStyle = 'rgba(110, 231, 249, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 54, outerRx - 6, outerRy - 4, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.restore();
  }

  _drawAmphitheaterTiers(ctx) {
    const cx = this._centerX;
    const cy = this._focalY;
    const { tierCount, tierBaseRx, tierStepRx, tierAspect } = AMPHITHEATER_LAYOUT;

    ctx.save();
    for (let i = tierCount - 1; i >= 0; i -= 1) {
      const rx = tierBaseRx + i * tierStepRx;
      const ry = rx * tierAspect;

      // Dark stone terrace sweep
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.96, Math.PI * 2.04);
      ctx.closePath();

      const tierGrad = ctx.createLinearGradient(0, cy - ry, 0, cy + 20);
      tierGrad.addColorStop(0, i % 2 === 0 ? THEME.stoneTierLight : THEME.stoneTierMid);
      tierGrad.addColorStop(1, THEME.stoneTierDark);
      ctx.fillStyle = tierGrad;
      ctx.fill();

      // Subtle step riser shadow & warm/cool edge highlight
      ctx.strokeStyle = i === 0 ? 'rgba(226, 184, 122, 0.30)' : THEME.stoneRim;
      ctx.lineWidth = i === 0 ? 2 : 1.25;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.01, Math.PI * 1.99);
      ctx.stroke();
    }

    // Radial stone stair aisles dividing the amphitheater wedges
    const aisleOffsets = [-0.72, -0.36, 0, 0.36, 0.72];
    const innerRx = tierBaseRx;
    const outerRx = tierBaseRx + (tierCount - 1) * tierStepRx;

    ctx.strokeStyle = 'rgba(226, 184, 122, 0.08)';
    ctx.lineWidth = 2;

    for (const offset of aisleOffsets) {
      const angle = -Math.PI / 2 + offset;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerRx, cy + Math.sin(angle) * innerRx * tierAspect);
      ctx.lineTo(cx + Math.cos(angle) * outerRx, cy + Math.sin(angle) * outerRx * tierAspect);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawStagePlatform(ctx, phase) {
    const cx = this._centerX;
    const cy = this._focalY;
    const { stageRx, stageRy } = AMPHITHEATER_LAYOUT;

    ctx.save();

    // Recessed orchestra pit shadow
    ctx.fillStyle = '#070608';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, stageRx + 24, stageRy + 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark rosewood & bronze stage apron
    const woodGrad = ctx.createLinearGradient(0, cy - stageRy, 0, cy + stageRy);
    woodGrad.addColorStop(0, THEME.stageApron);
    woodGrad.addColorStop(0.42, THEME.stageFloorTop);
    woodGrad.addColorStop(0.78, THEME.stageFloorMid);
    woodGrad.addColorStop(1, THEME.stageFloorBottom);

    ctx.fillStyle = woodGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, stageRx, stageRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle inlaid radial floor seams inside stage
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, stageRx - 4, stageRy - 3, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(12, 6, 5, 0.45)';
    ctx.lineWidth = 1;
    for (let y = cy - stageRy; y <= cy + stageRy; y += 16) {
      ctx.beginPath();
      ctx.moveTo(cx - stageRx, y);
      ctx.lineTo(cx + stageRx, y);
      ctx.stroke();
    }
    ctx.restore();

    // Machined brass stage rim ring
    const shimmer = 0.34 + Math.sin(phase * 1.1) * 0.05;
    ctx.strokeStyle = `rgba(226, 184, 122, ${shimmer})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, stageRx, stageRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle inner stage bezel
    ctx.strokeStyle = 'rgba(110, 231, 249, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, stageRx - 14, stageRy - 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawForegroundParapet(ctx) {
    const y = this._height - 62;
    ctx.save();

    const deckGrad = ctx.createLinearGradient(0, y, 0, this._height);
    deckGrad.addColorStop(0, 'rgba(18, 20, 28, 0.92)');
    deckGrad.addColorStop(1, '#08090e');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, y, this._width, 62);

    ctx.strokeStyle = 'rgba(226, 184, 122, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(this._width, y);
    ctx.stroke();

    ctx.restore();
  }

  _drawStageReadyCue(ctx, phase) {
    const cx = this._centerX;
    const y = this._height - 30;
    const alpha = 0.68 + Math.sin(phase * 1.4) * 0.12;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = `rgba(226, 184, 122, ${alpha})`;
    ctx.font = '600 11px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(
      'DRAG / CLICK MALLET TO RAIL TO CONNECT  ·  SHIFT / RIGHT-CLICK FLIPS POLARITY  ·  ESC / P PAUSE  ·  G GRID',
      cx,
      y
    );
    ctx.restore();
  }

  _drawArchitecturalGrid(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.11)';
    ctx.lineWidth = 1;

    for (let x = 80; x < this._width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this._height);
      ctx.stroke();
    }

    for (let y = 80; y < this._height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this._width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(110, 231, 249, 0.28)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(this._centerX, 0);
    ctx.lineTo(this._centerX, this._height);
    ctx.moveTo(0, this._height / 2);
    ctx.lineTo(this._width, this._height / 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(212, 137, 71, 0.35)';
    ctx.strokeRect(48, 48, this._width - 96, this._height - 96);

    ctx.fillStyle = 'rgba(226, 184, 122, 0.65)';
    ctx.font = '500 11px ui-monospace, Consolas, monospace';
    ctx.fillText('1280 x 720 LOGICAL SAFE AREA', 58, 66);
    ctx.restore();
  }
}

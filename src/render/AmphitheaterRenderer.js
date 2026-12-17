import { STAGE_CONFIG, THEME } from '../core/config.js';

/**
 * Renders the Percussion Amphitheater backdrop, stage architecture,
 * ambient acoustic lighting, and optional layout guides in 1280x720 logical space.
 */
export class AmphitheaterRenderer {
  constructor() {
    this._width = STAGE_CONFIG.logicalWidth;
    this._height = STAGE_CONFIG.logicalHeight;
    this._centerX = this._width / 2;
    this._focalY = this._height * 0.78;
  }

  /**
   * Draw the full amphitheater scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} options
   * @param {number} options.elapsed Total elapsed simulation seconds
   * @param {boolean} options.ambientMotion Whether subtle light/wave motion is active
   * @param {boolean} options.showStageGrid Whether to render architectural alignment grid
   * @param {boolean} options.showStagePrompt Whether to show the empty gameplay-shell indicator
   * @param {number} [options.dimAmount] Optional backdrop dim amount (0..1)
   */
  render(ctx, {
    elapsed,
    ambientMotion = true,
    showStageGrid = false,
    showStagePrompt = false,
    dimAmount = 0,
  }) {
    const phase = ambientMotion ? elapsed : 0;

    this._drawSkyAndGlow(ctx, phase);
    this._drawColonnadeArch(ctx);
    this._drawAmphitheaterTiers(ctx);
    this._drawStagePlatform(ctx, phase);
    this._drawAcousticMotif(ctx, phase);
    this._drawSpotlights(ctx, phase);

    if (showStagePrompt) {
      this._drawStageReadyCue(ctx, phase);
    }

    if (showStageGrid) {
      this._drawArchitecturalGrid(ctx);
    }

    if (dimAmount > 0) {
      ctx.fillStyle = `rgba(10, 7, 5, ${dimAmount})`;
      ctx.fillRect(0, 0, this._width, this._height);
    }
  }

  _drawSkyAndGlow(ctx, phase) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this._height);
    skyGrad.addColorStop(0, THEME.skyTop);
    skyGrad.addColorStop(0.55, THEME.skyHorizon);
    skyGrad.addColorStop(1, '#120b09');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this._width, this._height);

    // Warm horizon acoustic aura behind the amphitheater rim
    const pulse = 1 + Math.sin(phase * 0.7) * 0.04;
    const aura = ctx.createRadialGradient(
      this._centerX,
      this._height * 0.48,
      40,
      this._centerX,
      this._height * 0.48,
      540 * pulse
    );
    aura.addColorStop(0, 'rgba(218, 138, 66, 0.22)');
    aura.addColorStop(0.55, 'rgba(130, 62, 34, 0.10)');
    aura.addColorStop(1, 'rgba(19, 14, 12, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, this._width, this._height);
  }

  _drawColonnadeArch(ctx) {
    const cx = this._centerX;
    const cy = this._focalY;
    const outerRadius = 610;
    const pillarCount = 13;

    ctx.save();
    // Subtle outer amphitheater rim arc
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Distant colonnade silhouettes along the upper arc
    for (let i = 0; i < pillarCount; i += 1) {
      const t = i / (pillarCount - 1);
      const angle = Math.PI * (1.16 + t * 0.68);
      const px = cx + Math.cos(angle) * (outerRadius - 12);
      const py = cy + Math.sin(angle) * (outerRadius - 12) * 0.76;

      ctx.fillStyle = 'rgba(42, 30, 24, 0.8)';
      ctx.fillRect(px - 7, py - 46, 14, 48);

      ctx.fillStyle = 'rgba(226, 184, 122, 0.18)';
      ctx.fillRect(px - 10, py - 49, 20, 4);
    }
    ctx.restore();
  }

  _drawAmphitheaterTiers(ctx) {
    const cx = this._centerX;
    const cy = this._focalY;
    const tierCount = 6;
    const baseRadius = 250;
    const step = 56;

    ctx.save();
    for (let i = tierCount - 1; i >= 0; i -= 1) {
      const rx = baseRadius + i * step;
      const ry = rx * 0.68;

      // Stone terrace fill
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.closePath();

      const shade = i % 2 === 0 ? THEME.stoneTierMid : THEME.stoneTierDark;
      ctx.fillStyle = shade;
      ctx.fill();

      // Stone ledge highlight
      ctx.strokeStyle = i === 0 ? 'rgba(226, 184, 122, 0.28)' : THEME.stoneRim;
      ctx.lineWidth = i === 0 ? 2 : 1.25;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.03, Math.PI * 1.97);
      ctx.stroke();
    }

    // Radial aisle dividers radiating up the amphitheater tiers
    const aisleAngles = [-0.62, -0.31, 0, 0.31, 0.62];
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.08)';
    ctx.lineWidth = 2;

    for (const offset of aisleAngles) {
      const angle = -Math.PI / 2 + offset;
      const innerRx = baseRadius;
      const outerRx = baseRadius + (tierCount - 1) * step;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerRx, cy + Math.sin(angle) * innerRx * 0.68);
      ctx.lineTo(cx + Math.cos(angle) * outerRx, cy + Math.sin(angle) * outerRx * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawStagePlatform(ctx, phase) {
    const cx = this._centerX;
    const cy = this._focalY;

    ctx.save();

    // Orchestra pit floor shadow
    ctx.fillStyle = '#120b09';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 300, 120, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosewood wooden stage ellipse
    const woodGrad = ctx.createLinearGradient(0, cy - 110, 0, cy + 120);
    woodGrad.addColorStop(0, THEME.stageApron);
    woodGrad.addColorStop(0.45, THEME.stageFloorTop);
    woodGrad.addColorStop(1, THEME.stageFloorBottom);

    ctx.fillStyle = woodGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 276, 108, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle wooden plank lines
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 272, 104, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(20, 9, 6, 0.35)';
    ctx.lineWidth = 1;
    for (let y = cy - 90; y <= cy + 115; y += 16) {
      ctx.beginPath();
      ctx.moveTo(cx - 280, y);
      ctx.lineTo(cx + 280, y);
      ctx.stroke();
    }
    ctx.restore();

    // Brass stage rim trim
    const shimmer = 0.32 + Math.sin(phase * 1.1) * 0.06;
    ctx.strokeStyle = `rgba(226, 184, 122, ${shimmer})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 276, 108, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawAcousticMotif(ctx, phase) {
    const cx = this._centerX;
    const cy = this._focalY + 8;

    ctx.save();
    // Subtle concentric resonance rings on the stage floor
    for (let i = 0; i < 3; i += 1) {
      const waveProgress = ((phase * 0.22 + i * 0.33) % 1);
      const radiusX = 70 + waveProgress * 175;
      const radiusY = radiusX * 0.37;
      const alpha = (1 - waveProgress) * 0.14;

      ctx.strokeStyle = `rgba(226, 184, 122, ${alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Minimalist architectural marimba silhouette centerpiece (purely visual scenery)
    const barCount = 9;
    const totalWidth = 188;
    const barWidth = 13;
    const gap = (totalWidth - barCount * barWidth) / (barCount - 1);
    const startX = cx - totalWidth / 2;

    // Frame rails
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX - 16, cy - 10);
    ctx.lineTo(startX + totalWidth + 16, cy - 4);
    ctx.stroke();

    for (let i = 0; i < barCount; i += 1) {
      const x = startX + i * (barWidth + gap);
      const t = i / (barCount - 1);
      const barHeight = 44 - t * 18;
      const y = cy - barHeight / 2 - 8;

      ctx.fillStyle = 'rgba(110, 53, 38, 0.65)';
      ctx.strokeStyle = 'rgba(226, 184, 122, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSpotlights(ctx, phase) {
    const sway = Math.sin(phase * 0.45) * 28;
    const beams = [
      { originX: this._centerX - 310, targetX: this._centerX - 40 + sway },
      { originX: this._centerX + 310, targetX: this._centerX + 40 - sway },
    ];

    ctx.save();
    for (const beam of beams) {
      const grad = ctx.createLinearGradient(beam.originX, -40, beam.targetX, this._focalY + 40);
      grad.addColorStop(0, 'rgba(255, 224, 178, 0.14)');
      grad.addColorStop(0.65, 'rgba(226, 184, 122, 0.05)');
      grad.addColorStop(1, 'rgba(226, 184, 122, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(beam.originX - 24, -20);
      ctx.lineTo(beam.originX + 24, -20);
      ctx.lineTo(beam.targetX + 165, this._focalY + 45);
      ctx.lineTo(beam.targetX - 165, this._focalY + 45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawStageReadyCue(ctx, phase) {
    const cx = this._centerX;
    const y = this._height * 0.34;
    const alpha = 0.72 + Math.sin(phase * 1.6) * 0.12;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = `rgba(226, 184, 122, ${alpha})`;
    ctx.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('STAGE INITIALIZED', cx, y - 16);

    ctx.fillStyle = 'rgba(246, 239, 230, 0.88)';
    ctx.font = '600 22px Georgia, "Palatino Linotype", serif';
    ctx.fillText('Amphitheater Canvas Ready', cx, y + 10);

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '400 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('Press Esc or P to pause  ·  Press G to toggle alignment grid', cx, y + 38);
    ctx.restore();
  }

  _drawArchitecturalGrid(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.12)';
    ctx.lineWidth = 1;

    // 80px modular layout grid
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

    // Center axes
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.34)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(this._centerX, 0);
    ctx.lineTo(this._centerX, this._height);
    ctx.moveTo(0, this._height / 2);
    ctx.lineTo(this._width, this._height / 2);
    ctx.stroke();

    // Title-safe margin box (48px inset)
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(212, 137, 71, 0.38)';
    ctx.strokeRect(48, 48, this._width - 96, this._height - 96);

    ctx.fillStyle = 'rgba(226, 184, 122, 0.65)';
    ctx.font = '500 11px ui-monospace, Consolas, monospace';
    ctx.fillText('1280 x 720 LOGICAL SAFE AREA', 58, 66);
    ctx.restore();
  }
}

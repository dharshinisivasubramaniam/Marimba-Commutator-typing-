import { THEME } from '../core/config.js';
import { hitTestCircle } from './CollisionBounds.js';

/**
 * Interactive acoustic mallet-pitch resonator node seated along the amphitheater stage apron.
 * Maintains pitch identity, DC polarity (+1 / -1), rail patch state, spring displacement, and bounds.
 */
export class MalletNode {
  /**
   * @param {object} options
   * @param {string} options.id
   * @param {string} options.noteLabel
   * @param {number} options.x
   * @param {number} options.y
   * @param {number} [options.radius]
   * @param {number} [options.pitchIndex]
   * @param {1 | -1} [options.chargePolarity]
   */
  constructor({
    id,
    noteLabel,
    x,
    y,
    radius = 19,
    pitchIndex = 0,
    chargePolarity = 1,
  }) {
    this.id = id;
    this.noteLabel = noteLabel;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.pitchIndex = pitchIndex;

    // Collision boundary in logical stage coordinates
    this.bounds = {
      kind: 'circle',
      x,
      y,
      radius: radius + 5,
    };

    // Unique per-instance state variables
    this.chargePolarity = chargePolarity;
    this.connectedRailId = null;
    this.railProgress = 0.5;
    this.pitchDetuneCents = 0;

    this.hovered = false;
    this.selected = false;
    this.pressed = false;
    this.strikeEnergy = 0;
    this.strikePhase = 0;
    this.displacement = 0;
    this.rippleProgress = 1;
    this.strikeCount = 0;
    this.cooldown = 0;

    // Visual feedback timers
    this.validFlash = 0;
    this.invalidFlash = 0;
    this.shakePhase = 0;
  }

  /**
   * Test whether a logical point falls within this mallet node's collision boundary.
   * @param {number} px
   * @param {number} py
   * @returns {boolean}
   */
  containsPoint(px, py) {
    return hitTestCircle(px, py, this.bounds).hit;
  }

  /**
   * Assign or adjust this mallet node's rail connection and pitch-tuning progress.
   * @param {string | null} railId
   * @param {number} [progress]
   */
  setRailConnection(railId, progress = 0.5) {
    this.connectedRailId = railId;
    this.railProgress = Math.max(0.08, Math.min(0.92, progress));
    this.pitchDetuneCents = railId ? Math.round((this.railProgress - 0.5) * 60) : 0;
  }

  /**
   * Flash valid or invalid connection feedback on this node.
   * @param {'valid' | 'invalid'} kind
   */
  triggerFeedback(kind) {
    if (kind === 'valid') {
      this.validFlash = 1;
    } else {
      this.invalidFlash = 1;
      this.shakePhase = 0;
    }
  }

  /**
   * Trigger a percussive strike on this mallet node.
   * @param {number} [intensity]
   */
  strike(intensity = 1) {
    this.strikeEnergy = Math.min(1, Math.max(this.strikeEnergy * 0.35, intensity));
    this.strikePhase = 0;
    this.rippleProgress = 0;
    this.strikeCount += 1;
    this.cooldown = 0.08;
    this.pressed = true;
  }

  /**
   * Advance spring displacement, ripple expansion, feedback flashes, and strike energy decay.
   * @param {number} dt
   */
  update(dt) {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.cooldown === 0) {
        this.pressed = false;
      }
    }

    if (this.strikeEnergy > 0.002) {
      this.strikePhase += dt * 26;
      this.strikeEnergy *= Math.exp(-dt * 4.4);
      this.displacement = Math.sin(this.strikePhase) * this.strikeEnergy * 6.5;
    } else {
      this.strikeEnergy = 0;
      this.displacement = 0;
    }

    if (this.rippleProgress < 1) {
      this.rippleProgress = Math.min(1, this.rippleProgress + dt * 2.1);
    }

    if (this.validFlash > 0) {
      this.validFlash = Math.max(0, this.validFlash - dt * 1.9);
    }

    if (this.invalidFlash > 0) {
      this.invalidFlash = Math.max(0, this.invalidFlash - dt * 1.8);
      this.shakePhase += dt * 48;
    }
  }

  /**
   * Render the mallet resonator pad, animated mallet head, polarity state, and strike shockwave.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   * @param {boolean} [showBounds]
   */
  render(ctx, phase, showBounds = false) {
    const hoverLift = this.hovered || this.selected ? -2.5 : 0;
    const shakeX = this.invalidFlash > 0 ? Math.sin(this.shakePhase) * this.invalidFlash * 4.5 : 0;
    const renderX = this.x + shakeX;
    const malletY = this.y + hoverLift + this.displacement;
    const glow = Math.min(1, (this.hovered || this.selected ? 0.42 : 0.1) + this.strikeEnergy * 0.9);
    const isPositive = this.chargePolarity > 0;

    ctx.save();

    // Expanding acoustic shockwave ripple on strike
    if (this.rippleProgress < 1) {
      const rippleR = this.radius + this.rippleProgress * 34;
      const alpha = (1 - this.rippleProgress) * 0.65;
      ctx.strokeStyle = isPositive
        ? `rgba(242, 207, 151, ${alpha})`
        : `rgba(110, 231, 249, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(renderX, this.y, rippleR, rippleR * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Valid / invalid connection confirmation ring
    if (this.validFlash > 0 || this.invalidFlash > 0) {
      const isInvalid = this.invalidFlash >= this.validFlash;
      const flashAlpha = isInvalid ? this.invalidFlash : this.validFlash;
      ctx.strokeStyle = isInvalid
        ? `rgba(248, 113, 113, ${flashAlpha * 0.9})`
        : `rgba(52, 211, 153, ${flashAlpha * 0.9})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(
        renderX,
        this.y + 2,
        this.radius + 7,
        (this.radius + 7) * 0.62,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Resonator base collar recessed into stage apron
    ctx.fillStyle = '#120d0d';
    if (this.selected) {
      ctx.strokeStyle = 'rgba(255, 246, 218, 0.92)';
    } else if (this.hovered) {
      ctx.strokeStyle = isPositive ? 'rgba(242, 207, 151, 0.8)' : 'rgba(110, 231, 249, 0.8)';
    } else {
      ctx.strokeStyle = isPositive ? 'rgba(226, 184, 122, 0.36)' : 'rgba(110, 231, 249, 0.32)';
    }
    ctx.lineWidth = this.hovered || this.selected ? 2 : 1.4;
    ctx.beginPath();
    ctx.ellipse(renderX, this.y + 3, this.radius, this.radius * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosewood marimba bar tile inside collar
    const barGrad = ctx.createLinearGradient(
      renderX - this.radius,
      this.y - 6,
      renderX + this.radius,
      this.y + 8
    );
    barGrad.addColorStop(0, '#5a281d');
    barGrad.addColorStop(0.5, '#7c3929');
    barGrad.addColorStop(1, '#441d15');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.ellipse(renderX, this.y + 1, this.radius * 0.78, this.radius * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft resonance aura when hovered, selected, or struck
    if (glow > 0.08) {
      const aura = ctx.createRadialGradient(
        renderX,
        malletY,
        2,
        renderX,
        malletY,
        this.radius * 1.85
      );
      aura.addColorStop(
        0,
        isPositive
          ? `rgba(244, 198, 120, ${0.42 * glow})`
          : `rgba(110, 231, 249, ${0.38 * glow})`
      );
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(renderX, malletY, this.radius * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating mallet striker head & shaft accent
    const idleFloat = Math.sin(phase * 2.2 + this.pitchIndex * 0.75) * 1.1;
    const headY = malletY - 6 + idleFloat;

    ctx.strokeStyle = 'rgba(226, 184, 122, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(renderX + 8, headY + 12);
    ctx.lineTo(renderX, headY);
    ctx.stroke();

    const headGrad = ctx.createRadialGradient(
      renderX - 2,
      headY - 2,
      1,
      renderX,
      headY,
      8.5
    );
    if (isPositive) {
      headGrad.addColorStop(0, this.strikeEnergy > 0.25 ? '#fff3d6' : THEME.brass);
      headGrad.addColorStop(1, '#8c5a2b');
    } else {
      headGrad.addColorStop(0, this.strikeEnergy > 0.25 ? '#e6fcff' : THEME.electricCyan);
      headGrad.addColorStop(1, '#256b7d');
    }
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = isPositive ? 'rgba(255, 236, 200, 0.55)' : 'rgba(180, 248, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(renderX, headY, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Polarity symbol (+ / -) on mallet head
    ctx.fillStyle = '#0e1118';
    ctx.font = '700 10px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPositive ? '+' : '−', renderX, headY + 0.5);

    // Note & connection status label below node
    const detuneTag = this.connectedRailId && this.pitchDetuneCents !== 0
      ? ` ${this.pitchDetuneCents > 0 ? '+' : ''}${this.pitchDetuneCents}¢`
      : '';
    ctx.fillStyle = this.hovered || this.selected || this.strikeEnergy > 0.2
      ? 'rgba(246, 239, 230, 0.94)'
      : 'rgba(226, 184, 122, 0.68)';
    ctx.font = '600 9.5px ui-monospace, Consolas, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(`${this.noteLabel}${detuneTag}`, renderX, this.y + this.radius * 0.68);

    if (showBounds) {
      ctx.strokeStyle = isPositive
        ? 'rgba(244, 198, 120, 0.45)'
        : 'rgba(110, 231, 249, 0.45)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.bounds.x, this.bounds.y, this.bounds.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

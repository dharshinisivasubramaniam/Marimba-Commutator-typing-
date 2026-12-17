import { THEME } from '../core/config.js';
import { hitTestCircle } from './CollisionBounds.js';

/**
 * Interactive acoustic mallet resonator node seated along the amphitheater stage apron.
 * Maintains strike energy, spring displacement, ripple state, and circular collision bounds.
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
   */
  constructor({ id, noteLabel, x, y, radius = 19, pitchIndex = 0 }) {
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
    this.hovered = false;
    this.pressed = false;
    this.strikeEnergy = 0;
    this.strikePhase = 0;
    this.displacement = 0;
    this.rippleProgress = 1;
    this.strikeCount = 0;
    this.cooldown = 0;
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
   * Advance spring displacement, ripple expansion, and strike energy decay.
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
  }

  /**
   * Render the mallet resonator pad, animated mallet head, and strike shockwave.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   * @param {boolean} [showBounds]
   */
  render(ctx, phase, showBounds = false) {
    const hoverLift = this.hovered ? -2.5 : 0;
    const malletY = this.y + hoverLift + this.displacement;
    const glow = Math.min(1, (this.hovered ? 0.35 : 0.1) + this.strikeEnergy * 0.9);

    ctx.save();

    // Expanding acoustic shockwave ripple on strike
    if (this.rippleProgress < 1) {
      const rippleR = this.radius + this.rippleProgress * 34;
      const alpha = (1 - this.rippleProgress) * 0.65;
      ctx.strokeStyle = `rgba(242, 207, 151, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, rippleR, rippleR * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Resonator base collar recessed into stage apron
    ctx.fillStyle = '#120d0d';
    ctx.strokeStyle = this.hovered
      ? 'rgba(242, 207, 151, 0.72)'
      : 'rgba(226, 184, 122, 0.32)';
    ctx.lineWidth = this.hovered ? 2 : 1.4;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 3, this.radius, this.radius * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosewood marimba bar tile inside collar
    const barGrad = ctx.createLinearGradient(
      this.x - this.radius,
      this.y - 6,
      this.x + this.radius,
      this.y + 8
    );
    barGrad.addColorStop(0, '#5a281d');
    barGrad.addColorStop(0.5, '#7c3929');
    barGrad.addColorStop(1, '#441d15');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 1, this.radius * 0.78, this.radius * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft resonance aura when hovered or struck
    if (glow > 0.08) {
      const aura = ctx.createRadialGradient(this.x, malletY, 2, this.x, malletY, this.radius * 1.85);
      aura.addColorStop(0, `rgba(244, 198, 120, ${0.42 * glow})`);
      aura.addColorStop(0.55, `rgba(110, 231, 249, ${0.14 * this.strikeEnergy})`);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(this.x, malletY, this.radius * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle floating mallet striker head & shaft accent
    const idleFloat = Math.sin(phase * 2.2 + this.pitchIndex * 0.75) * 1.1;
    const headY = malletY - 6 + idleFloat;

    ctx.strokeStyle = 'rgba(226, 184, 122, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.x + 8, headY + 12);
    ctx.lineTo(this.x, headY);
    ctx.stroke();

    const headGrad = ctx.createRadialGradient(
      this.x - 2,
      headY - 2,
      1,
      this.x,
      headY,
      8.5
    );
    headGrad.addColorStop(0, this.strikeEnergy > 0.25 ? '#fff3d6' : THEME.brass);
    headGrad.addColorStop(1, '#8c5a2b');
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = 'rgba(255, 236, 200, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(this.x, headY, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Note label badge
    ctx.fillStyle = this.hovered || this.strikeEnergy > 0.2
      ? 'rgba(246, 239, 230, 0.92)'
      : 'rgba(226, 184, 122, 0.58)';
    ctx.font = '600 9.5px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(this.noteLabel, this.x, this.y + this.radius * 0.68);

    if (showBounds) {
      ctx.strokeStyle = 'rgba(244, 198, 120, 0.45)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.bounds.x, this.bounds.y, this.bounds.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

import { hitTestCircle } from './CollisionBounds.js';

/**
 * Interactive electrical connection node on the amphitheater rail network.
 * Tracks charge level, polarity, overcharge state, pulse boost, and hit boundaries.
 */
export class ChargedNode {
  /**
   * @param {object} options
   * @param {string} options.id
   * @param {number} options.x
   * @param {number} options.y
   * @param {number} [options.radius]
   * @param {'cyan' | 'amber'} [options.tone]
   * @param {number} [options.initialCharge]
   * @param {number} [options.index]
   */
  constructor({
    id,
    x,
    y,
    radius = 8,
    tone = 'cyan',
    initialCharge = 0.45,
    index = 0,
  }) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.tone = tone;
    this.index = index;

    // Interactive collision boundary
    this.bounds = {
      kind: 'circle',
      x,
      y,
      radius: radius + 11,
    };

    // Unique per-node state variables
    this.chargeLevel = initialCharge;
    this.targetCharge = initialCharge;
    // Polarity: 0 = neutral rail socket, +1 = positive terminal, -1 = negative terminal
    this.polarity = 0;
    this.isOvercharged = initialCharge >= 0.85;
    this.pulseBoost = 0;
    this.arcAngle = index * 0.8;
    this.hovered = false;
    this.activationCount = 0;
    this.validFlash = 0;
    this.invalidFlash = 0;
  }

  /**
   * Test whether a logical point falls inside this charged node's collision boundary.
   * @param {number} px
   * @param {number} py
   * @returns {boolean}
   */
  containsPoint(px, py) {
    return hitTestCircle(px, py, this.bounds).hit;
  }

  /**
   * Energize the node from a rail current pulse or nearby mallet resonance.
   * @param {number} amount
   */
  receivePulse(amount) {
    this.pulseBoost = Math.max(this.pulseBoost, Math.min(1, amount));
    this.targetCharge = Math.min(1, this.targetCharge + amount * 0.14);
  }

  /**
   * Interactive trigger: sets or toggles terminal polarity and boosts charge.
   * @param {1 | -1 | 0} [nextPolarity]
   */
  triggerCharge(nextPolarity = undefined) {
    this.activationCount += 1;
    if (nextPolarity !== undefined) {
      this.polarity = nextPolarity;
    } else if (this.polarity === 0) {
      this.polarity = this.tone === 'cyan' ? -1 : 1;
    } else {
      this.polarity *= -1;
    }
    this.pulseBoost = 1;
    this.validFlash = 0.85;

    if (this.targetCharge >= 0.92) {
      this.targetCharge = 0.42;
    } else {
      this.targetCharge = Math.min(1, this.targetCharge + 0.28);
    }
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
    }
  }

  /**
   * Smoothly interpolate charge state, decay transient boosts, and spin polarity ticks.
   * @param {number} dt
   */
  update(dt) {
    if (this.targetCharge > 0.52) {
      this.targetCharge = Math.max(0.45, this.targetCharge - dt * 0.035);
    }
    this.chargeLevel += (this.targetCharge - this.chargeLevel) * Math.min(1, dt * 6);
    this.isOvercharged = this.chargeLevel >= 0.82;

    if (this.pulseBoost > 0.001) {
      this.pulseBoost *= Math.exp(-dt * 4.5);
    } else {
      this.pulseBoost = 0;
    }

    if (this.validFlash > 0) {
      this.validFlash = Math.max(0, this.validFlash - dt * 2.0);
    }
    if (this.invalidFlash > 0) {
      this.invalidFlash = Math.max(0, this.invalidFlash - dt * 1.9);
    }

    const spinDir = this.polarity !== 0 ? this.polarity : (this.index % 2 === 0 ? 1 : -1);
    const spinRate = 0.8 + this.chargeLevel * 2.2;
    this.arcAngle += dt * spinRate * spinDir;
  }

  /**
   * Render the charged junction socket, polarity collar, and dynamic corona glow.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   * @param {boolean} [showBounds]
   */
  render(ctx, phase, showBounds = false) {
    const idlePulse = 0.5 + Math.sin(phase * 2.1 + this.index * 0.7) * 0.12;
    const glowStrength = Math.min(
      1,
      idlePulse * 0.55 + this.chargeLevel * 0.45 + this.pulseBoost * 0.6 + (this.hovered ? 0.25 : 0)
    );

    const isCyan = this.polarity !== 0 ? this.polarity < 0 : this.tone === 'cyan';
    const coreColor = isCyan
      ? `rgba(110, 231, 249, ${0.45 + glowStrength * 0.55})`
      : `rgba(244, 198, 120, ${0.45 + glowStrength * 0.55})`;

    ctx.save();

    // Valid / invalid connection feedback ring
    if (this.validFlash > 0 || this.invalidFlash > 0) {
      const isInvalid = this.invalidFlash >= this.validFlash;
      const flashAlpha = isInvalid ? this.invalidFlash : this.validFlash;
      ctx.strokeStyle = isInvalid
        ? `rgba(248, 113, 113, ${flashAlpha * 0.92})`
        : `rgba(52, 211, 153, ${flashAlpha * 0.92})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft outer halo scaled by charge + pulse
    const haloRadius = this.radius * (2.1 + this.chargeLevel * 0.8 + this.pulseBoost * 1.1);
    const halo = ctx.createRadialGradient(this.x, this.y, 1, this.x, this.y, haloRadius);
    halo.addColorStop(
      0,
      isCyan
        ? `rgba(110, 231, 249, ${0.32 * glowStrength})`
        : `rgba(226, 184, 122, ${0.32 * glowStrength})`
    );
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(this.x, this.y, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    // Polarity orbital arc ticks when energized or hovered
    if (this.chargeLevel > 0.25 || this.hovered) {
      const ringR = this.radius + 3.5;
      ctx.strokeStyle = isCyan
        ? `rgba(110, 231, 249, ${0.35 + glowStrength * 0.45})`
        : `rgba(242, 207, 151, ${0.35 + glowStrength * 0.45})`;
      ctx.lineWidth = this.isOvercharged ? 1.8 : 1.2;

      for (let i = 0; i < 2; i += 1) {
        const a = this.arcAngle + i * Math.PI;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringR, a, a + 0.85);
        ctx.stroke();
      }
    }

    // Dark steel mounting flange
    ctx.fillStyle = '#121620';
    ctx.strokeStyle = this.hovered
      ? 'rgba(255, 242, 214, 0.88)'
      : 'rgba(226, 184, 122, 0.48)';
    ctx.lineWidth = this.hovered ? 2 : 1.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Energized inner core
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * (0.42 + this.chargeLevel * 0.16), 0, Math.PI * 2);
    ctx.fill();

    if (showBounds) {
      ctx.strokeStyle = isCyan
        ? 'rgba(110, 231, 249, 0.42)'
        : 'rgba(226, 184, 122, 0.42)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.bounds.x, this.bounds.y, this.bounds.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

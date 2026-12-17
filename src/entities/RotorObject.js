import { THEME } from '../core/config.js';
import { hitTestCircle, hitTestEllipse } from './CollisionBounds.js';

/**
 * Interactive mechanical rotor object (central commutator, wing dynamo, or escapement wheel).
 * Integrates smooth continuous rotation angles, torque impulse, speed gear, and hit bounds.
 */
export class RotorObject {
  /**
   * @param {object} options
   * @param {string} options.id
   * @param {'commutator' | 'dynamo' | 'escapement'} options.role
   * @param {number} options.x
   * @param {number} options.y
   * @param {number} options.radius
   * @param {number} [options.perspectiveY]
   * @param {number} [options.baseSpeed]
   * @param {number} [options.direction]
   */
  constructor({
    id,
    role,
    x,
    y,
    radius,
    perspectiveY = 1,
    baseSpeed = 0.6,
    direction = 1,
  }) {
    this.id = id;
    this.role = role;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.perspectiveY = perspectiveY;

    // Collision boundary matching logical screen footprint
    this.bounds = perspectiveY < 1
      ? {
          kind: 'ellipse',
          x,
          y,
          rx: radius + 14,
          ry: (radius + 14) * perspectiveY,
        }
      : {
          kind: 'circle',
          x,
          y,
          radius: radius + 8,
        };

    // Unique per-rotor state variables
    this.baseSpeed = baseSpeed;
    this.direction = direction;
    this.speedMultiplier = 1;
    this.angle = 0;
    this.innerAngle = 0;
    this.harmonicAngle = 0;
    this.angularVelocity = baseSpeed * direction;
    this.torqueImpulse = 0;
    this.engaged = true;
    this.hovered = false;
    this.interactionCount = 0;

    this._brushAngles = [-2.52, -0.62, 0.52, 2.62];
  }

  /**
   * Test whether a logical point falls inside this rotor's collision boundary.
   * @param {number} px
   * @param {number} py
   * @returns {boolean}
   */
  containsPoint(px, py) {
    if (this.bounds.kind === 'ellipse') {
      return hitTestEllipse(px, py, this.bounds).hit;
    }
    return hitTestCircle(px, py, this.bounds).hit;
  }

  /**
   * Compute logical world positions of commutator brush contacts (for commutator role).
   * @returns {Array<{ x: number, y: number, angle: number }>}
   */
  getBrushContacts() {
    if (this.role !== 'commutator') return [];
    const rimRadius = this.radius - 10;
    return this._brushAngles.map((angle) => ({
      x: this.x + Math.cos(angle) * rimRadius,
      y: this.y + Math.sin(angle) * rimRadius * this.perspectiveY,
      angle,
    }));
  }

  /**
   * Apply a smooth torque impulse and reverse/cycle rotational speed.
   * @param {boolean} [reverseDirection]
   */
  applyTorque(reverseDirection = true) {
    this.interactionCount += 1;
    this.torqueImpulse = 1;
    this.engaged = true;
    if (reverseDirection) {
      this.direction *= -1;
    }
    this.speedMultiplier = this.speedMultiplier === 1 ? 1.75 : 1;
  }

  /**
   * Smoothly integrate rotation angles and ease angular velocity without snapping.
   * @param {number} dt
   */
  update(dt) {
    if (this.torqueImpulse > 0.001) {
      this.torqueImpulse *= Math.exp(-dt * 3.2);
    } else {
      this.torqueImpulse = 0;
    }

    const activeScale = this.engaged ? this.speedMultiplier + this.torqueImpulse * 1.15 : 0;
    const targetVelocity = this.baseSpeed * this.direction * activeScale;
    this.angularVelocity += (targetVelocity - this.angularVelocity) * Math.min(1, dt * 5.5);

    this.angle += this.angularVelocity * dt;
    this.innerAngle -= this.angularVelocity * 1.6 * dt;
    this.harmonicAngle += this.angularVelocity * 2.25 * dt;
  }

  /**
   * Render this rotor object cleanly onto Canvas.
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} [showBounds]
   */
  render(ctx, showBounds = false) {
    if (this.role === 'commutator') {
      this._renderCommutator(ctx);
    } else if (this.role === 'dynamo') {
      this._renderDynamo(ctx);
    } else {
      this._renderEscapement(ctx);
    }

    if (showBounds) {
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 207, 151, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (this.bounds.kind === 'ellipse') {
        ctx.ellipse(this.bounds.x, this.bounds.y, this.bounds.rx, this.bounds.ry, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(this.bounds.x, this.bounds.y, this.bounds.radius, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  _renderEscapement(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Stone-mounted housing ring
    ctx.fillStyle = '#11151f';
    ctx.strokeStyle = this.hovered || this.torqueImpulse > 0.1
      ? 'rgba(110, 231, 249, 0.65)'
      : 'rgba(226, 184, 122, 0.28)';
    ctx.lineWidth = this.hovered ? 2 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating brass gear
    ctx.rotate(this.angle);
    this._drawGearWheel(ctx, {
      outerRadius: this.radius - 1,
      innerRadius: this.radius - 7,
      teeth: 12,
      spokes: 4,
      fill: THEME.brassDark,
      stroke: THEME.brass,
    });

    // Center axle pin
    ctx.fillStyle = THEME.electricCyan;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderDynamo(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Heavy dark-steel plinth base
    ctx.fillStyle = '#0e1118';
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-this.radius - 12, 16, (this.radius + 12) * 2, 62, 8);
    ctx.fill();
    ctx.stroke();

    // Recessed rotor housing
    ctx.fillStyle = '#121620';
    ctx.strokeStyle = this.hovered || this.torqueImpulse > 0.12
      ? 'rgba(110, 231, 249, 0.65)'
      : 'rgba(110, 231, 249, 0.22)';
    ctx.lineWidth = this.hovered ? 2.5 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Outer toothed flywheel rotor
    ctx.save();
    ctx.rotate(this.angle);
    this._drawGearWheel(ctx, {
      outerRadius: this.radius,
      innerRadius: this.radius - 10,
      teeth: 20,
      spokes: 6,
      fill: THEME.steelMid,
      stroke: THEME.brass,
    });
    ctx.restore();

    // Counter-rotating inner copper induction rotor
    ctx.save();
    ctx.rotate(this.innerAngle);
    this._drawGearWheel(ctx, {
      outerRadius: this.radius * 0.62,
      innerRadius: this.radius * 0.46,
      teeth: 12,
      spokes: 5,
      fill: THEME.copperDark,
      stroke: THEME.copper,
    });
    ctx.restore();

    // Stationary brass center cap & cyan indicator ring
    ctx.fillStyle = '#1b202b';
    ctx.strokeStyle = THEME.brass;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.electricCyan;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderCommutator(ctx) {
    const r = this.radius;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(1, this.perspectiveY);

    // Recessed mechanical pit well
    const wellGrad = ctx.createRadialGradient(0, 0, 20, 0, 0, r + 18);
    wellGrad.addColorStop(0, '#0a0d14');
    wellGrad.addColorStop(0.75, '#121620');
    wellGrad.addColorStop(1, '#08090d');
    ctx.fillStyle = wellGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r + 16, 0, Math.PI * 2);
    ctx.fill();

    // Outer stator scale ring
    ctx.strokeStyle = this.hovered || this.torqueImpulse > 0.1
      ? 'rgba(110, 231, 249, 0.58)'
      : 'rgba(226, 184, 122, 0.28)';
    ctx.lineWidth = this.hovered ? 2.5 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating slotted copper commutator ring (24 insulated segments)
    ctx.save();
    ctx.rotate(this.angle);
    this._drawCommutatorSegments(ctx, r - 2, r - 28, 24);
    ctx.restore();

    // Counter-rotating brass armature gear wheel
    ctx.save();
    ctx.rotate(this.innerAngle);
    this._drawGearWheel(ctx, {
      outerRadius: r - 36,
      innerRadius: r - 52,
      teeth: 20,
      spokes: 8,
      fill: THEME.steelMid,
      stroke: THEME.brass,
    });
    ctx.restore();

    // Inner rotating harmonic brass ring
    ctx.save();
    ctx.rotate(this.harmonicAngle);
    this._drawGearWheel(ctx, {
      outerRadius: 54,
      innerRadius: 42,
      teeth: 12,
      spokes: 6,
      fill: THEME.copperDark,
      stroke: THEME.brass,
    });
    ctx.restore();

    // Central stationary hub & glowing acoustic commutator core
    ctx.fillStyle = '#141822';
    ctx.strokeStyle = THEME.brass;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const coreRadius = 18 + this.torqueImpulse * 6;
    const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, coreRadius);
    coreGlow.addColorStop(0, '#c8f8ff');
    coreGlow.addColorStop(0.45, 'rgba(110, 231, 249, 0.7)');
    coreGlow.addColorStop(1, 'rgba(110, 231, 249, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Stationary carbon-brass brush blocks
    this._drawBrushHolders(ctx);
  }

  _drawCommutatorSegments(ctx, outerR, innerR, segmentCount) {
    const step = (Math.PI * 2) / segmentCount;
    const gap = 0.045;

    ctx.fillStyle = '#0d1017';
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < segmentCount; i += 1) {
      const a0 = i * step + gap;
      const a1 = (i + 1) * step - gap;

      ctx.beginPath();
      ctx.arc(0, 0, outerR, a0, a1);
      ctx.arc(0, 0, innerR, a1, a0, true);
      ctx.closePath();

      ctx.fillStyle = i % 2 === 0 ? THEME.copper : '#9b5833';
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 207, 151, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  _drawGearWheel(ctx, { outerRadius, innerRadius, teeth, spokes, fill, stroke }) {
    const step = (Math.PI * 2) / teeth;

    ctx.beginPath();
    for (let i = 0; i < teeth; i += 1) {
      const a0 = i * step;
      const a1 = a0 + step * 0.25;
      const a2 = a0 + step * 0.55;
      const a3 = a0 + step * 0.8;

      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
      } else {
        ctx.lineTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
      }
      ctx.lineTo(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius);
      ctx.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
      ctx.lineTo(Math.cos(a3) * innerRadius, Math.sin(a3) * innerRadius);
    }
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const rimInner = innerRadius * 0.72;
    ctx.fillStyle = '#0d1018';
    ctx.beginPath();
    ctx.arc(0, 0, rimInner, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, innerRadius * 0.08);
    for (let s = 0; s < spokes; s += 1) {
      const angle = (s * Math.PI * 2) / spokes;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * rimInner, Math.sin(angle) * rimInner);
      ctx.stroke();
    }
  }

  _drawBrushHolders(ctx) {
    const contacts = this.getBrushContacts();
    ctx.save();
    for (const contact of contacts) {
      ctx.save();
      ctx.translate(contact.x, contact.y);
      ctx.rotate(contact.angle);

      ctx.fillStyle = '#1b202b';
      ctx.strokeStyle = THEME.brass;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-4, -7, 22, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = THEME.electricCyan;
      ctx.beginPath();
      ctx.arc(-2, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }
}

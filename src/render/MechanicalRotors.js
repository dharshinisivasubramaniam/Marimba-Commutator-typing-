import { AMPHITHEATER_LAYOUT, THEME } from '../core/config.js';

/**
 * Renders the rotating mechanical commutator rotors, auxiliary wing dynamos,
 * and upper timing escapement gears within the Percussion Amphitheater.
 */
export class MechanicalRotors {
  constructor() {
    this._cx = AMPHITHEATER_LAYOUT.centerX;
    this._cy = AMPHITHEATER_LAYOUT.focalY + 6;
    this._perspectiveY = AMPHITHEATER_LAYOUT.commutatorPerspectiveY;
    this._commutatorRx = AMPHITHEATER_LAYOUT.commutatorRx;

    // Brush block angles (radians) around the central commutator perimeter
    this._brushAngles = [-2.52, -0.62, 0.52, 2.62];
  }

  /**
   * Compute logical world coordinates of the 4 commutator brush contacts
   * so VFX sparks can anchor cleanly to the spinning commutator rim.
   * @returns {Array<{ x: number, y: number, angle: number }>}
   */
  getBrushContacts() {
    const rimRadius = this._commutatorRx - 10;
    return this._brushAngles.map((angle) => ({
      x: this._cx + Math.cos(angle) * rimRadius,
      y: this._cy + Math.sin(angle) * rimRadius * this._perspectiveY,
      angle,
    }));
  }

  /**
   * Render all mechanical rotors in the amphitheater.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   */
  render(ctx, phase) {
    this._drawUpperEscapementRotors(ctx, phase);
    this._drawWingDynamos(ctx, phase);
    this._drawCentralCommutator(ctx, phase);
  }

  _drawUpperEscapementRotors(ctx, phase) {
    const rotors = [
      { x: 294, y: 222, speed: 0.55 },
      { x: 986, y: 222, speed: -0.55 },
    ];

    for (const rotor of rotors) {
      ctx.save();
      ctx.translate(rotor.x, rotor.y);

      // Stone-mounted housing ring
      ctx.fillStyle = '#11151f';
      ctx.strokeStyle = 'rgba(226, 184, 122, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating brass gear
      ctx.rotate(phase * rotor.speed);
      this._drawGearWheel(ctx, {
        outerRadius: 23,
        innerRadius: 17,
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
  }

  _drawWingDynamos(ctx, phase) {
    const { leftDynamo, rightDynamo } = AMPHITHEATER_LAYOUT;
    const dynamos = [
      { ...leftDynamo, dir: 1 },
      { ...rightDynamo, dir: -1 },
    ];

    for (const dynamo of dynamos) {
      ctx.save();
      ctx.translate(dynamo.x, dynamo.y);

      // Heavy dark-steel plinth base
      ctx.fillStyle = '#0e1118';
      ctx.strokeStyle = 'rgba(226, 184, 122, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-dynamo.radius - 12, 16, (dynamo.radius + 12) * 2, 62, 8);
      ctx.fill();
      ctx.stroke();

      // Recessed rotor housing
      ctx.fillStyle = '#121620';
      ctx.strokeStyle = 'rgba(110, 231, 249, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, dynamo.radius + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Outer toothed flywheel rotor
      ctx.save();
      ctx.rotate(phase * 0.72 * dynamo.dir);
      this._drawGearWheel(ctx, {
        outerRadius: dynamo.radius,
        innerRadius: dynamo.radius - 10,
        teeth: 20,
        spokes: 6,
        fill: THEME.steelMid,
        stroke: THEME.brass,
      });
      ctx.restore();

      // Counter-rotating inner copper induction rotor
      ctx.save();
      ctx.rotate(-phase * 1.15 * dynamo.dir);
      this._drawGearWheel(ctx, {
        outerRadius: dynamo.radius * 0.62,
        innerRadius: dynamo.radius * 0.46,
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
  }

  _drawCentralCommutator(ctx, phase) {
    const r = this._commutatorRx;

    ctx.save();
    ctx.translate(this._cx, this._cy);
    ctx.scale(1, this._perspectiveY);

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
    ctx.strokeStyle = 'rgba(226, 184, 122, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating slotted copper commutator ring (24 insulated segments)
    ctx.save();
    ctx.rotate(phase * 0.42);
    this._drawCommutatorSegments(ctx, r - 2, r - 28, 24);
    ctx.restore();

    // Counter-rotating brass armature gear wheel inside the commutator
    ctx.save();
    ctx.rotate(-phase * 0.68);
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
    ctx.rotate(phase * 0.95);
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

    const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    coreGlow.addColorStop(0, '#c8f8ff');
    coreGlow.addColorStop(0.45, 'rgba(110, 231, 249, 0.65)');
    coreGlow.addColorStop(1, 'rgba(110, 231, 249, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Stationary carbon-brass brush blocks mounted in perspective around the ring
    this._drawBrushHolders(ctx);
  }

  _drawCommutatorSegments(ctx, outerR, innerR, segmentCount) {
    const step = (Math.PI * 2) / segmentCount;
    const gap = 0.045;

    // Backing insulation ring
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

    // Gear teeth perimeter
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

    // Inner cutout rim
    const rimInner = innerRadius * 0.72;
    ctx.fillStyle = '#0d1018';
    ctx.beginPath();
    ctx.arc(0, 0, rimInner, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Radial mechanical spokes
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

      // Brass brush clamp extending outward toward the stage perimeter
      ctx.fillStyle = '#1b202b';
      ctx.strokeStyle = THEME.brass;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-4, -7, 22, 14, 3);
      ctx.fill();
      ctx.stroke();

      // Carbon contact tip touching the commutator copper ring
      ctx.fillStyle = THEME.electricCyan;
      ctx.beginPath();
      ctx.arc(-2, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }
}

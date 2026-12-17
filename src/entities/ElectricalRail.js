import { THEME } from '../core/config.js';
import { hitTestEllipticalArc, hitTestPolyline } from './CollisionBounds.js';

/**
 * Interactive electrical busbar or conduit rail object.
 * Tracks voltage, conduction state, surge timer, flow direction, and rail hit bounds.
 */
export class ElectricalRail {
  /**
   * @param {object} options
   * @param {string} options.id
   * @param {'arc' | 'polyline'} options.kind
   * @param {string} options.color
   * @param {string} options.baseColor
   * @param {number} [options.cx]
   * @param {number} [options.cy]
   * @param {number} [options.rx]
   * @param {number} [options.ry]
   * @param {number} [options.startAngle]
   * @param {number} [options.endAngle]
   * @param {Array<{ x: number, y: number }>} [options.points]
   * @param {number} [options.hitRadius]
   * @param {number} [options.flowDirection]
   * @param {string[]} [options.connectedNodeIds]
   */
  constructor({
    id,
    kind,
    color,
    baseColor,
    cx = 0,
    cy = 0,
    rx = 0,
    ry = 0,
    startAngle = 0,
    endAngle = 0,
    points = null,
    hitRadius = 12,
    flowDirection = 1,
    connectedNodeIds = [],
  }) {
    this.id = id;
    this.kind = kind;
    this.color = color;
    this.baseColor = baseColor;
    this.cx = cx;
    this.cy = cy;
    this.rx = rx;
    this.ry = ry;
    this.startAngle = startAngle;
    this.endAngle = endAngle;
    this.points = points;
    this.hitRadius = hitRadius;
    this.connectedNodeIds = connectedNodeIds;

    // Unique per-rail state variables
    this.active = true;
    this.dcCircuitClosed = false;
    this.voltage = 0.65;
    this.targetVoltage = 0.65;
    this.surgeTimer = 0;
    this.flowDirection = flowDirection;
    this.flowPhase = 0;
    this.hovered = false;
    this.triggerCount = 0;
    this.validFlash = 0;
    this.invalidFlash = 0;
  }

  /**
   * Test whether a logical point falls within `hitRadius` of this rail path.
   * @param {number} px
   * @param {number} py
   * @returns {{ hit: boolean, distance: number, t: number, closestPoint: { x: number, y: number } }}
   */
  hitTestPoint(px, py) {
    if (this.kind === 'arc') {
      return hitTestEllipticalArc(px, py, {
        cx: this.cx,
        cy: this.cy,
        rx: this.rx,
        ry: this.ry,
        startAngle: this.startAngle,
        endAngle: this.endAngle,
        hitRadius: this.hitRadius,
      });
    }
    return hitTestPolyline(px, py, this.points, this.hitRadius);
  }

  /**
   * Trigger a voltage surge and optionally reverse current flow direction.
   * @param {boolean} [reverseFlow]
   */
  triggerSurge(reverseFlow = false) {
    this.triggerCount += 1;
    this.active = true;
    this.surgeTimer = 0.85;
    this.targetVoltage = 1;
    if (reverseFlow) {
      this.flowDirection *= -1;
    }
  }

  /**
   * Flash valid or invalid connection feedback along this rail.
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
   * Toggle conduction state between energized and standby.
   */
  toggleConduction() {
    this.active = !this.active;
    this.targetVoltage = this.active ? 0.72 : 0.2;
    if (this.active) {
      this.surgeTimer = 0.55;
    }
  }

  /**
   * Sample a point along this rail at normalized progress `t` in [0, 1].
   * @param {number} t
   * @returns {{ x: number, y: number }}
   */
  samplePosition(t) {
    const clampedT = Math.max(0, Math.min(1, t));
    if (this.kind === 'arc') {
      const angle = this.startAngle + (this.endAngle - this.startAngle) * clampedT;
      return {
        x: this.cx + Math.cos(angle) * this.rx,
        y: this.cy + Math.sin(angle) * this.ry,
      };
    }

    const pts = this.points;
    if (!pts || pts.length < 2) {
      return { x: 0, y: 0 };
    }

    let totalLength = 0;
    const lengths = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      lengths.push(len);
      totalLength += len;
    }

    if (totalLength === 0) {
      return { x: pts[0].x, y: pts[0].y };
    }

    let remaining = clampedT * totalLength;
    for (let i = 0; i < lengths.length; i += 1) {
      if (remaining <= lengths[i] || i === lengths.length - 1) {
        const localT = lengths[i] === 0 ? 0 : remaining / lengths[i];
        return {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT,
        };
      }
      remaining -= lengths[i];
    }

    return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };
  }

  /**
   * Smoothly decay surge intensity, feedback flashes, and advance DC flow phase.
   * @param {number} dt
   */
  update(dt) {
    if (this.surgeTimer > 0) {
      this.surgeTimer = Math.max(0, this.surgeTimer - dt);
      if (this.surgeTimer === 0 && this.active) {
        this.targetVoltage = this.dcCircuitClosed ? 0.88 : 0.65;
      }
    }

    if (this.validFlash > 0) {
      this.validFlash = Math.max(0, this.validFlash - dt * 1.9);
    }
    if (this.invalidFlash > 0) {
      this.invalidFlash = Math.max(0, this.invalidFlash - dt * 1.8);
    }

    this.voltage += (this.targetVoltage - this.voltage) * Math.min(1, dt * 6);
    if (this.active) {
      const flowSpeed = 0.14 + this.voltage * 0.22;
      this.flowPhase = (this.flowPhase + dt * flowSpeed * this.flowDirection + 1) % 1;
    }
  }

  /**
   * Trace the canvas path for this rail.
   * @param {CanvasRenderingContext2D} ctx
   */
  tracePath(ctx) {
    ctx.beginPath();
    if (this.kind === 'arc') {
      ctx.ellipse(this.cx, this.cy, this.rx, this.ry, 0, this.startAngle, this.endAngle);
    } else if (this.points && this.points.length > 0) {
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length; i += 1) {
        ctx.lineTo(this.points[i].x, this.points[i].y);
      }
    }
  }

  /**
   * Render the rail housing, conductive core, hover glow, and optional bounds.
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} [showBounds]
   */
  render(ctx, showBounds = false) {
    const isCyan = this.color === THEME.electricCyan;
    const filamentAlpha = Math.min(1, 0.2 + this.voltage * 0.55 + (this.hovered ? 0.22 : 0));

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Hover / surge outer halo
    if (this.hovered || this.surgeTimer > 0) {
      const auraAlpha = Math.min(0.42, (this.hovered ? 0.18 : 0) + this.surgeTimer * 0.35);
      this.tracePath(ctx);
      ctx.strokeStyle = isCyan
        ? `rgba(110, 231, 249, ${auraAlpha})`
        : `rgba(242, 207, 151, ${auraAlpha})`;
      ctx.lineWidth = 10;
      ctx.stroke();
    }

    // Dark metallic rail housing
    this.tracePath(ctx);
    ctx.strokeStyle = 'rgba(7, 10, 16, 0.9)';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Conductive busbar body
    this.tracePath(ctx);
    ctx.strokeStyle = this.baseColor;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Energized inner filament
    this.tracePath(ctx);
    ctx.strokeStyle = isCyan
      ? `rgba(110, 231, 249, ${filamentAlpha})`
      : `rgba(226, 184, 122, ${filamentAlpha})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (showBounds) {
      this.tracePath(ctx);
      ctx.strokeStyle = isCyan
        ? 'rgba(110, 231, 249, 0.22)'
        : 'rgba(226, 184, 122, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = this.hitRadius * 2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

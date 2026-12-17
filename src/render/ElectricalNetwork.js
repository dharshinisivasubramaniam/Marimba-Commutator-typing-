import { AMPHITHEATER_LAYOUT, THEME } from '../core/config.js';

/**
 * Defines and renders the amphitheater's curved busbar electrical rails,
 * radial stage feeder conduits, insulator mounts, and energized connection nodes.
 */
export class ElectricalNetwork {
  constructor() {
    this._cx = AMPHITHEATER_LAYOUT.centerX;
    this._cy = AMPHITHEATER_LAYOUT.focalY;
    this._aspect = AMPHITHEATER_LAYOUT.tierAspect;

    this._rails = this._buildRails();
    this._nodes = this._buildNodes();
  }

  /** @returns {Array<object>} Rail path definitions for rendering and current-pulse VFX. */
  getRails() {
    return this._rails;
  }

  /** @returns {Array<object>} Connection node definitions. */
  getNodes() {
    return this._nodes;
  }

  /**
   * Render all electrical rails, brackets, and connection nodes.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   * @param {Map<string, number>} [nodeBoosts] Optional per-node glow boost (0..1)
   */
  render(ctx, phase, nodeBoosts = null) {
    this._drawRails(ctx);
    this._drawInsulatorBrackets(ctx);
    this._drawNodes(ctx, phase, nodeBoosts);
  }

  _buildRails() {
    const cx = this._cx;
    const cy = this._cy;
    const { tierBaseRx, tierStepRx, leftDynamo, rightDynamo } = AMPHITHEATER_LAYOUT;

    const innerTierRx = tierBaseRx + tierStepRx * 1.45;
    const outerTierRx = tierBaseRx + tierStepRx * 3.45;

    // Curved amphitheater busbar arcs
    const arcRails = [
      {
        id: 'arc-inner',
        kind: 'arc',
        cx,
        cy,
        rx: innerTierRx,
        ry: innerTierRx * this._aspect,
        startAngle: Math.PI * 1.07,
        endAngle: Math.PI * 1.93,
        color: THEME.electricCyan,
        baseColor: THEME.railBase,
      },
      {
        id: 'arc-outer',
        kind: 'arc',
        cx,
        cy,
        rx: outerTierRx,
        ry: outerTierRx * this._aspect,
        startAngle: Math.PI * 1.11,
        endAngle: Math.PI * 1.89,
        color: THEME.brass,
        baseColor: THEME.railCopper,
      },
    ];

    // Straight / segmented feeder conduits linking dynamos, tiers, and central stage
    const conduitRails = [
      {
        id: 'feeder-left-stage',
        kind: 'polyline',
        points: [
          { x: leftDynamo.x + 56, y: leftDynamo.y - 8 },
          { x: 310, y: 514 },
          { x: cx - 186, y: cy + 44 },
          { x: cx - 137, y: cy + 47 },
        ],
        color: THEME.electricCyan,
        baseColor: THEME.railBase,
      },
      {
        id: 'feeder-right-stage',
        kind: 'polyline',
        points: [
          { x: rightDynamo.x - 56, y: rightDynamo.y - 8 },
          { x: 970, y: 514 },
          { x: cx + 186, y: cy + 44 },
          { x: cx + 137, y: cy + 47 },
        ],
        color: THEME.electricCyan,
        baseColor: THEME.railBase,
      },
      {
        id: 'feeder-left-upper',
        kind: 'polyline',
        points: [
          { x: leftDynamo.x + 12, y: leftDynamo.y - 68 },
          { x: 256, y: 342 },
          { x: cx - 168, y: cy - 46 },
          { x: cx - 129, y: cy - 42 },
        ],
        color: THEME.brass,
        baseColor: THEME.railCopper,
      },
      {
        id: 'feeder-right-upper',
        kind: 'polyline',
        points: [
          { x: rightDynamo.x - 12, y: rightDynamo.y - 68 },
          { x: 1024, y: 342 },
          { x: cx + 168, y: cy - 46 },
          { x: cx + 129, y: cy - 42 },
        ],
        color: THEME.brass,
        baseColor: THEME.railCopper,
      },
      {
        id: 'parapet-bus',
        kind: 'polyline',
        points: [
          { x: leftDynamo.x + 28, y: leftDynamo.y + 62 },
          { x: 356, y: 658 },
          { x: 924, y: 658 },
          { x: rightDynamo.x - 28, y: rightDynamo.y + 62 },
        ],
        color: THEME.electricCyan,
        baseColor: THEME.railBase,
      },
    ];

    return [...arcRails, ...conduitRails];
  }

  _buildNodes() {
    const cx = this._cx;
    const cy = this._cy;
    const { tierBaseRx, tierStepRx, leftDynamo, rightDynamo } = AMPHITHEATER_LAYOUT;
    const innerRx = tierBaseRx + tierStepRx * 1.45;
    const outerRx = tierBaseRx + tierStepRx * 3.45;

    const nodes = [];

    // Symmetrical tier junction nodes along both amphitheater rail arcs
    const innerAngles = [1.14, 1.32, 1.5, 1.68, 1.86];
    innerAngles.forEach((piMul, idx) => {
      const a = Math.PI * piMul;
      nodes.push({
        id: `tier-inner-${idx}`,
        x: cx + Math.cos(a) * innerRx,
        y: cy + Math.sin(a) * innerRx * this._aspect,
        radius: 7.5,
        tone: 'cyan',
      });
    });

    const outerAngles = [1.18, 1.38, 1.62, 1.82];
    outerAngles.forEach((piMul, idx) => {
      const a = Math.PI * piMul;
      nodes.push({
        id: `tier-outer-${idx}`,
        x: cx + Math.cos(a) * outerRx,
        y: cy + Math.sin(a) * outerRx * this._aspect,
        radius: 7,
        tone: 'amber',
      });
    });

    // Primary stage perimeter brush-feeder terminals
    const stageTerminals = [
      { id: 'stage-nw', x: cx - 168, y: cy - 46, tone: 'amber' },
      { id: 'stage-ne', x: cx + 168, y: cy - 46, tone: 'amber' },
      { id: 'stage-sw', x: cx - 186, y: cy + 44, tone: 'cyan' },
      { id: 'stage-se', x: cx + 186, y: cy + 44, tone: 'cyan' },
    ];
    for (const term of stageTerminals) {
      nodes.push({ ...term, radius: 9 });
    }

    // Flank dynamo junctions & lower parapet bus terminals
    nodes.push(
      { id: 'dynamo-left-top', x: leftDynamo.x + 12, y: leftDynamo.y - 68, radius: 8, tone: 'amber' },
      { id: 'dynamo-right-top', x: rightDynamo.x - 12, y: rightDynamo.y - 68, radius: 8, tone: 'amber' },
      { id: 'dynamo-left-mid', x: leftDynamo.x + 56, y: leftDynamo.y - 8, radius: 8.5, tone: 'cyan' },
      { id: 'dynamo-right-mid', x: rightDynamo.x - 56, y: rightDynamo.y - 8, radius: 8.5, tone: 'cyan' },
      { id: 'parapet-left', x: 356, y: 658, radius: 7, tone: 'cyan' },
      { id: 'parapet-center', x: cx, y: 658, radius: 8.5, tone: 'amber' },
      { id: 'parapet-right', x: 924, y: 658, radius: 7, tone: 'cyan' }
    );

    return nodes;
  }

  _drawRails(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const rail of this._rails) {
      // Dark metallic rail housing
      this._traceRailPath(ctx, rail);
      ctx.strokeStyle = 'rgba(7, 10, 16, 0.9)';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Conductive busbar body
      this._traceRailPath(ctx, rail);
      ctx.strokeStyle = rail.baseColor;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Subtle energized inner filament
      this._traceRailPath(ctx, rail);
      ctx.strokeStyle = rail.color === THEME.electricCyan
        ? 'rgba(110, 231, 249, 0.45)'
        : 'rgba(226, 184, 122, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawInsulatorBrackets(ctx) {
    ctx.save();
    for (const rail of this._rails) {
      if (rail.kind !== 'arc') continue;

      const bracketCount = 13;
      for (let i = 1; i < bracketCount - 1; i += 1) {
        const t = i / (bracketCount - 1);
        const angle = rail.startAngle + (rail.endAngle - rail.startAngle) * t;
        const bx = rail.cx + Math.cos(angle) * rail.rx;
        const by = rail.cy + Math.sin(angle) * rail.ry;

        ctx.fillStyle = '#1b202b';
        ctx.strokeStyle = 'rgba(226, 184, 122, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx - 4, by - 4, 8, 8, 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawNodes(ctx, phase, nodeBoosts) {
    ctx.save();
    for (let i = 0; i < this._nodes.length; i += 1) {
      const node = this._nodes[i];
      const boost = nodeBoosts ? (nodeBoosts.get(node.id) || 0) : 0;
      const idlePulse = 0.55 + Math.sin(phase * 2.1 + i * 0.7) * 0.16;
      const glowStrength = Math.min(1, idlePulse + boost * 0.65);

      const coreColor = node.tone === 'cyan'
        ? `rgba(110, 231, 249, ${0.55 + glowStrength * 0.45})`
        : `rgba(244, 198, 120, ${0.55 + glowStrength * 0.45})`;

      // Soft outer terminal halo
      const haloRadius = node.radius * (2.2 + boost * 1.1);
      const halo = ctx.createRadialGradient(
        node.x,
        node.y,
        1,
        node.x,
        node.y,
        haloRadius
      );
      halo.addColorStop(
        0,
        node.tone === 'cyan'
          ? `rgba(110, 231, 249, ${0.26 * glowStrength})`
          : `rgba(226, 184, 122, ${0.26 * glowStrength})`
      );
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(node.x, node.y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Dark steel mounting flange
      ctx.fillStyle = '#121620';
      ctx.strokeStyle = 'rgba(226, 184, 122, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner energized socket core
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _traceRailPath(ctx, rail) {
    ctx.beginPath();
    if (rail.kind === 'arc') {
      ctx.ellipse(rail.cx, rail.cy, rail.rx, rail.ry, 0, rail.startAngle, rail.endAngle);
    } else if (rail.points && rail.points.length > 0) {
      ctx.moveTo(rail.points[0].x, rail.points[0].y);
      for (let i = 1; i < rail.points.length; i += 1) {
        ctx.lineTo(rail.points[i].x, rail.points[i].y);
      }
    }
  }
}

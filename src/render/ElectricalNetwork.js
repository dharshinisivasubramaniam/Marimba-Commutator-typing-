import { AMPHITHEATER_LAYOUT, THEME } from '../core/config.js';
import { ChargedNode } from '../entities/ChargedNode.js';
import { ElectricalRail } from '../entities/ElectricalRail.js';

/**
 * Manages the amphitheater's interactive ElectricalRail and ChargedNode entities,
 * plus insulator bracket hardware.
 */
export class ElectricalNetwork {
  constructor() {
    this._cx = AMPHITHEATER_LAYOUT.centerX;
    this._cy = AMPHITHEATER_LAYOUT.focalY;
    this._aspect = AMPHITHEATER_LAYOUT.tierAspect;

    this._rails = this._buildRails();
    this._nodes = this._buildNodes();
  }

  /** @returns {ElectricalRail[]} Interactive electrical rail objects. */
  getRails() {
    return this._rails;
  }

  /** @returns {ChargedNode[]} Interactive charged connection node objects. */
  getNodes() {
    return this._nodes;
  }

  /**
   * Advance rail conduction states and charged node states.
   * @param {number} dt
   */
  update(dt) {
    for (const rail of this._rails) {
      rail.update(dt);
    }
    for (const node of this._nodes) {
      node.update(dt);
    }
  }

  /**
   * Render all electrical rails, insulator brackets, and charged nodes.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   * @param {boolean} [showBounds]
   */
  render(ctx, phase, showBounds = false) {
    for (const rail of this._rails) {
      rail.render(ctx, showBounds);
    }
    this._drawInsulatorBrackets(ctx);
    for (const node of this._nodes) {
      node.render(ctx, phase, showBounds);
    }
  }

  _buildRails() {
    const cx = this._cx;
    const cy = this._cy;
    const { tierBaseRx, tierStepRx, leftDynamo, rightDynamo } = AMPHITHEATER_LAYOUT;

    const innerTierRx = tierBaseRx + tierStepRx * 1.45;
    const outerTierRx = tierBaseRx + tierStepRx * 3.45;

    return [
      new ElectricalRail({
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
        flowDirection: 1,
        connectedNodeIds: ['tier-inner-0', 'tier-inner-1', 'tier-inner-2', 'tier-inner-3', 'tier-inner-4'],
      }),
      new ElectricalRail({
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
        flowDirection: -1,
        connectedNodeIds: ['tier-outer-0', 'tier-outer-1', 'tier-outer-2', 'tier-outer-3'],
      }),
      new ElectricalRail({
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
        flowDirection: 1,
        connectedNodeIds: ['dynamo-left-mid', 'stage-sw'],
      }),
      new ElectricalRail({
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
        flowDirection: -1,
        connectedNodeIds: ['dynamo-right-mid', 'stage-se'],
      }),
      new ElectricalRail({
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
        flowDirection: 1,
        connectedNodeIds: ['dynamo-left-top', 'stage-nw'],
      }),
      new ElectricalRail({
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
        flowDirection: -1,
        connectedNodeIds: ['dynamo-right-top', 'stage-ne'],
      }),
      new ElectricalRail({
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
        flowDirection: 1,
        connectedNodeIds: ['parapet-left', 'parapet-center', 'parapet-right'],
      }),
    ];
  }

  _buildNodes() {
    const cx = this._cx;
    const cy = this._cy;
    const { tierBaseRx, tierStepRx, leftDynamo, rightDynamo } = AMPHITHEATER_LAYOUT;
    const innerRx = tierBaseRx + tierStepRx * 1.45;
    const outerRx = tierBaseRx + tierStepRx * 3.45;

    const specs = [];

    const innerAngles = [1.14, 1.32, 1.5, 1.68, 1.86];
    innerAngles.forEach((piMul, idx) => {
      const a = Math.PI * piMul;
      specs.push({
        id: `tier-inner-${idx}`,
        x: cx + Math.cos(a) * innerRx,
        y: cy + Math.sin(a) * innerRx * this._aspect,
        radius: 7.5,
        tone: 'cyan',
        initialCharge: 0.45,
      });
    });

    const outerAngles = [1.18, 1.38, 1.62, 1.82];
    outerAngles.forEach((piMul, idx) => {
      const a = Math.PI * piMul;
      specs.push({
        id: `tier-outer-${idx}`,
        x: cx + Math.cos(a) * outerRx,
        y: cy + Math.sin(a) * outerRx * this._aspect,
        radius: 7,
        tone: 'amber',
        initialCharge: 0.42,
      });
    });

    specs.push(
      { id: 'stage-nw', x: cx - 168, y: cy - 46, radius: 9, tone: 'amber', initialCharge: 0.56 },
      { id: 'stage-ne', x: cx + 168, y: cy - 46, radius: 9, tone: 'amber', initialCharge: 0.56 },
      { id: 'stage-sw', x: cx - 186, y: cy + 44, radius: 9, tone: 'cyan', initialCharge: 0.6 },
      { id: 'stage-se', x: cx + 186, y: cy + 44, radius: 9, tone: 'cyan', initialCharge: 0.6 },
      { id: 'dynamo-left-top', x: leftDynamo.x + 12, y: leftDynamo.y - 68, radius: 8, tone: 'amber', initialCharge: 0.5 },
      { id: 'dynamo-right-top', x: rightDynamo.x - 12, y: rightDynamo.y - 68, radius: 8, tone: 'amber', initialCharge: 0.5 },
      { id: 'dynamo-left-mid', x: leftDynamo.x + 56, y: leftDynamo.y - 8, radius: 8.5, tone: 'cyan', initialCharge: 0.55 },
      { id: 'dynamo-right-mid', x: rightDynamo.x - 56, y: rightDynamo.y - 8, radius: 8.5, tone: 'cyan', initialCharge: 0.55 },
      { id: 'parapet-left', x: 356, y: 658, radius: 7, tone: 'cyan', initialCharge: 0.45 },
      { id: 'parapet-center', x: cx, y: 658, radius: 8.5, tone: 'amber', initialCharge: 0.62 },
      { id: 'parapet-right', x: 924, y: 658, radius: 7, tone: 'cyan', initialCharge: 0.45 }
    );

    return specs.map((spec, index) => new ChargedNode({ ...spec, index }));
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
}

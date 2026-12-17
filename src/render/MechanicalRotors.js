import { AMPHITHEATER_LAYOUT } from '../core/config.js';
import { RotorObject } from '../entities/RotorObject.js';

/**
 * Manages the amphitheater's interactive RotorObject instances
 * (central commutator, twin wing dynamos, and twin upper escapement wheels).
 */
export class MechanicalRotors {
  constructor() {
    this._rotors = this._buildRotors();
    this._centralCommutator = this._rotors.find((r) => r.role === 'commutator');
  }

  /** @returns {RotorObject[]} Interactive mechanical rotor objects. */
  getRotors() {
    return this._rotors;
  }

  /**
   * Compute logical world positions of the 4 commutator brush contacts.
   * @returns {Array<{ x: number, y: number, angle: number }>}
   */
  getBrushContacts() {
    return this._centralCommutator ? this._centralCommutator.getBrushContacts() : [];
  }

  /**
   * Advance smooth rotational angles and torque impulses for all rotors.
   * @param {number} dt
   */
  update(dt) {
    for (const rotor of this._rotors) {
      rotor.update(dt);
    }
  }

  /**
   * Render all rotor objects onto Canvas.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} _phase
   * @param {boolean} [showBounds]
   */
  render(ctx, _phase = 0, showBounds = false) {
    for (const rotor of this._rotors) {
      rotor.render(ctx, showBounds);
    }
  }

  _buildRotors() {
    const {
      centerX,
      focalY,
      commutatorRx,
      commutatorPerspectiveY,
      leftDynamo,
      rightDynamo,
    } = AMPHITHEATER_LAYOUT;

    return [
      new RotorObject({
        id: 'escapement-left',
        role: 'escapement',
        x: 294,
        y: 222,
        radius: 24,
        baseSpeed: 0.55,
        direction: 1,
      }),
      new RotorObject({
        id: 'escapement-right',
        role: 'escapement',
        x: 986,
        y: 222,
        radius: 24,
        baseSpeed: 0.55,
        direction: -1,
      }),
      new RotorObject({
        id: 'dynamo-left',
        role: 'dynamo',
        x: leftDynamo.x,
        y: leftDynamo.y,
        radius: leftDynamo.radius,
        baseSpeed: 0.72,
        direction: 1,
      }),
      new RotorObject({
        id: 'dynamo-right',
        role: 'dynamo',
        x: rightDynamo.x,
        y: rightDynamo.y,
        radius: rightDynamo.radius,
        baseSpeed: 0.72,
        direction: -1,
      }),
      new RotorObject({
        id: 'central-commutator',
        role: 'commutator',
        x: centerX,
        y: focalY + 6,
        radius: commutatorRx,
        perspectiveY: commutatorPerspectiveY,
        baseSpeed: 0.42,
        direction: 1,
      }),
    ];
  }
}

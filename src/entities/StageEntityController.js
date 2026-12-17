import { AMPHITHEATER_LAYOUT } from '../core/config.js';
import { MalletNode } from './MalletNode.js';

const NOTE_LABELS = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5'];

/**
 * Coordinates interactive stage entities (MalletNodes, ChargedNodes,
 * ElectricalRails, and RotorObjects) with logical hit-testing and state coupling.
 */
export class StageEntityController {
  /**
   * @param {object} options
   * @param {import('../render/ElectricalNetwork.js').ElectricalNetwork} options.electricalNetwork
   * @param {import('../render/MechanicalRotors.js').MechanicalRotors} options.mechanicalRotors
   * @param {import('../render/LightingAndVfx.js').LightingAndVfx} options.vfx
   */
  constructor({ electricalNetwork, mechanicalRotors, vfx }) {
    this._electricalNetwork = electricalNetwork;
    this._mechanicalRotors = mechanicalRotors;
    this._vfx = vfx;

    this._malletNodes = this._buildMalletNodes();
    this._hoveredTarget = null;
  }

  /** @returns {MalletNode[]} */
  getMalletNodes() {
    return this._malletNodes;
  }

  /**
   * Advance mallet spring physics and strike ripples.
   * @param {number} dt
   */
  update(dt) {
    for (const mallet of this._malletNodes) {
      mallet.update(dt);
    }
  }

  /**
   * Render all MalletNodes onto the stage apron.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   * @param {boolean} [showBounds]
   */
  renderMalletNodes(ctx, phase, showBounds = false) {
    for (const mallet of this._malletNodes) {
      mallet.render(ctx, phase, showBounds);
    }
  }

  /**
   * Clear hover state across all interactive stage entities.
   */
  clearHover() {
    this._setAllHoverFalse();
    this._hoveredTarget = null;
  }

  /**
   * Hit-test logical stage coordinates and update hovered entity state.
   * @param {number} x
   * @param {number} y
   * @returns {{ cursor: string, hit: object | null }}
   */
  handlePointerMove(x, y) {
    this._setAllHoverFalse();
    const hit = this._findTopEntityAt(x, y);
    this._hoveredTarget = hit;

    if (hit) {
      hit.entity.hovered = true;
      return { cursor: 'pointer', hit };
    }
    return { cursor: 'default', hit: null };
  }

  /**
   * Handle pointer click at logical stage coordinates and trigger entity response.
   * @param {number} x
   * @param {number} y
   * @param {{ shiftKey?: boolean }} [options]
   * @returns {object | null} The interacted entity descriptor, if any
   */
  handlePointerDown(x, y, { shiftKey = false } = {}) {
    const hit = this._findTopEntityAt(x, y);
    if (!hit) return null;

    if (hit.kind === 'mallet') {
      this._triggerMalletInteraction(hit.entity);
    } else if (hit.kind === 'node') {
      this._triggerNodeInteraction(hit.entity);
    } else if (hit.kind === 'rotor') {
      this._triggerRotorInteraction(hit.entity, !shiftKey);
    } else if (hit.kind === 'rail') {
      this._triggerRailInteraction(hit.entity, hit.railResult.t, shiftKey);
    }

    return hit;
  }

  _buildMalletNodes() {
    const cx = AMPHITHEATER_LAYOUT.centerX;
    const cy = AMPHITHEATER_LAYOUT.focalY + 6;
    const rx = 216;
    const ry = 104;
    const startAngle = Math.PI * 0.26;
    const endAngle = Math.PI * 0.74;

    return NOTE_LABELS.map((noteLabel, index) => {
      const t = index / (NOTE_LABELS.length - 1);
      const angle = endAngle - t * (endAngle - startAngle);
      return new MalletNode({
        id: `mallet-${noteLabel.toLowerCase()}`,
        noteLabel,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
        radius: 17,
        pitchIndex: index,
      });
    });
  }

  _findTopEntityAt(x, y) {
    // 1. Foreground MalletNodes
    for (const mallet of this._malletNodes) {
      if (mallet.containsPoint(x, y)) {
        return { kind: 'mallet', entity: mallet };
      }
    }

    // 2. ChargedNodes on rail junctions
    for (const node of this._electricalNetwork.getNodes()) {
      if (node.containsPoint(x, y)) {
        return { kind: 'node', entity: node };
      }
    }

    // 3. Mechanical RotorObjects (check smaller satellite rotors before central commutator)
    const rotors = this._mechanicalRotors.getRotors();
    for (let i = 0; i < rotors.length; i += 1) {
      if (rotors[i].containsPoint(x, y)) {
        return { kind: 'rotor', entity: rotors[i] };
      }
    }

    // 4. ElectricalRails (pick closest rail within hitRadius)
    let bestRail = null;
    let bestResult = null;
    for (const rail of this._electricalNetwork.getRails()) {
      const res = rail.hitTestPoint(x, y);
      if (res.hit && (!bestResult || res.distance < bestResult.distance)) {
        bestRail = rail;
        bestResult = res;
      }
    }

    if (bestRail) {
      return { kind: 'rail', entity: bestRail, railResult: bestResult };
    }

    return null;
  }

  _setAllHoverFalse() {
    for (const mallet of this._malletNodes) {
      mallet.hovered = false;
    }
    for (const node of this._electricalNetwork.getNodes()) {
      node.hovered = false;
    }
    for (const rotor of this._mechanicalRotors.getRotors()) {
      rotor.hovered = false;
    }
    for (const rail of this._electricalNetwork.getRails()) {
      rail.hovered = false;
    }
  }

  _triggerMalletInteraction(mallet) {
    mallet.strike(1);

    // Energize nearest stage ChargedNode and emit a travelling pulse
    let closestNode = null;
    let closestDist = Infinity;
    for (const node of this._electricalNetwork.getNodes()) {
      const d = Math.hypot(node.x - mallet.x, node.y - mallet.y);
      if (d < closestDist) {
        closestDist = d;
        closestNode = node;
      }
    }

    if (closestNode) {
      closestNode.receivePulse(0.9);
      this._emitOnConnectedRails(closestNode.id);
    }
  }

  _triggerNodeInteraction(node) {
    node.triggerCharge();
    this._emitOnConnectedRails(node.id);
  }

  _triggerRotorInteraction(rotor, reverseDirection) {
    rotor.applyTorque(reverseDirection);

    // Surge rails connected near this rotor
    const rails = this._electricalNetwork.getRails();
    if (rotor.id === 'dynamo-left') {
      this._surgeRailById(rails, 'feeder-left-stage');
      this._surgeRailById(rails, 'feeder-left-upper');
    } else if (rotor.id === 'dynamo-right') {
      this._surgeRailById(rails, 'feeder-right-stage');
      this._surgeRailById(rails, 'feeder-right-upper');
    } else if (rotor.role === 'commutator') {
      this._surgeRailById(rails, 'feeder-left-stage');
      this._surgeRailById(rails, 'feeder-right-stage');
    } else {
      this._surgeRailById(rails, 'arc-inner');
    }
  }

  _triggerRailInteraction(rail, progress, reverseFlow) {
    rail.triggerSurge(reverseFlow);
    this._vfx.spawnPulse(rail, progress, rail.flowDirection);
  }

  _emitOnConnectedRails(nodeId) {
    for (const rail of this._electricalNetwork.getRails()) {
      if (rail.connectedNodeIds.includes(nodeId)) {
        rail.triggerSurge(false);
        this._vfx.spawnPulse(rail, rail.flowDirection > 0 ? 0.12 : 0.88, rail.flowDirection);
      }
    }
  }

  _surgeRailById(rails, railId) {
    const rail = rails.find((item) => item.id === railId);
    if (rail) {
      rail.triggerSurge(false);
      this._vfx.spawnPulse(rail, 0.15, rail.flowDirection);
    }
  }
}

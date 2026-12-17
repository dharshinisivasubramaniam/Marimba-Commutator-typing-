import { AMPHITHEATER_LAYOUT, STAGE_CONFIG } from '../core/config.js';
import { ConnectionSystem } from './ConnectionSystem.js';
import { MalletNode } from './MalletNode.js';

const NOTE_LABELS = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5'];

/**
 * Coordinates interactive stage entities (MalletNodes, ChargedNodes,
 * ElectricalRails, and RotorObjects), DC connection patching, and live preview feedback.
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
    this._connectionSystem = new ConnectionSystem({
      malletNodes: this._malletNodes,
      rails: this._electricalNetwork.getRails(),
      chargedNodes: this._electricalNetwork.getNodes(),
    });

    this._selectedMallet = null;
    this._draggingMallet = null;
    this._dragStart = null;
    this._hasDragged = false;
    this._pointerPos = { x: AMPHITHEATER_LAYOUT.centerX, y: AMPHITHEATER_LAYOUT.focalY };
    this._preview = null;
  }

  /** @returns {MalletNode[]} */
  getMalletNodes() {
    return this._malletNodes;
  }

  /** @returns {ConnectionSystem} */
  getConnectionSystem() {
    return this._connectionSystem;
  }

  /**
   * Advance mallet spring physics, strike ripples, and connection feedback timers.
   * @param {number} dt
   */
  update(dt) {
    for (const mallet of this._malletNodes) {
      mallet.update(dt);
    }
    this._connectionSystem.update(dt);
  }

  /**
   * Render DC patch tethers and rail clamps linking connected mallet nodes to rails.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   */
  renderConnections(ctx, phase) {
    const railsById = new Map(
      this._electricalNetwork.getRails().map((rail) => [rail.id, rail])
    );

    ctx.save();
    for (const mallet of this._malletNodes) {
      if (!mallet.connectedRailId) continue;
      const rail = railsById.get(mallet.connectedRailId);
      if (!rail) continue;

      const anchor = rail.samplePosition(mallet.railProgress);
      const isPositive = mallet.chargePolarity > 0;
      const ctrlX = (mallet.x + anchor.x) / 2;
      const ctrlY = Math.min(mallet.y, anchor.y) - 26;

      // Subtle glowing DC patch conduit
      ctx.strokeStyle = isPositive
        ? 'rgba(226, 184, 122, 0.36)'
        : 'rgba(110, 231, 249, 0.36)';
      ctx.lineWidth = mallet.hovered || mallet.selected ? 2.6 : 1.9;
      ctx.beginPath();
      ctx.moveTo(mallet.x, mallet.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, anchor.x, anchor.y);
      ctx.stroke();

      // Travelling DC current bead along patch tether
      const flowT = isPositive ? (phase * 0.65) % 1 : 1 - ((phase * 0.65) % 1);
      const invT = 1 - flowT;
      const bx = invT * invT * mallet.x + 2 * invT * flowT * ctrlX + flowT * flowT * anchor.x;
      const by = invT * invT * mallet.y + 2 * invT * flowT * ctrlY + flowT * flowT * anchor.y;

      ctx.fillStyle = isPositive ? 'rgba(255, 228, 174, 0.9)' : 'rgba(190, 250, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Machined rail tap clamp at anchor point
      ctx.fillStyle = '#111620';
      ctx.strokeStyle = isPositive ? 'rgba(242, 207, 151, 0.85)' : 'rgba(110, 231, 249, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPositive ? '#f2cf97' : '#6ee7f9';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
   * Render live connection preview wire and valid/invalid feedback banner.
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} [showBanner]
   */
  renderOverlayFeedback(ctx, showBanner = true) {
    this._renderConnectionPreview(ctx);
    if (showBanner) {
      this._renderFeedbackBanner(ctx);
    }
  }

  /**
   * Clear hover, drag, and selection state across all stage entities.
   */
  clearHover() {
    this._setAllHoverFalse();
    this._preview = null;
  }

  /**
   * Reset active drag/selection state when exiting interactive mode.
   */
  clearInteractionState() {
    this.clearHover();
    this._clearSelection();
    this._draggingMallet = null;
    this._dragStart = null;
    this._hasDragged = false;
  }

  /**
   * Hit-test logical stage coordinates and update hovered entity or live patch preview.
   * @param {number} x
   * @param {number} y
   * @returns {{ cursor: string, hit: object | null }}
   */
  handlePointerMove(x, y) {
    this._pointerPos = { x, y };
    this._setAllHoverFalse();

    if (this._draggingMallet && this._dragStart) {
      const moved = Math.hypot(x - this._dragStart.x, y - this._dragStart.y);
      if (moved > 8) {
        this._hasDragged = true;
      }
    }

    const activeMallet = this._draggingMallet || this._selectedMallet;
    if (activeMallet) {
      const targetRailHit = this._findRailTargetAt(x, y);
      if (targetRailHit) {
        const validation = this._connectionSystem.validateMalletConnection(
          activeMallet,
          targetRailHit.rail
        );
        targetRailHit.rail.hovered = true;
        this._preview = {
          mallet: activeMallet,
          rail: targetRailHit.rail,
          t: targetRailHit.t,
          anchor: targetRailHit.anchor,
          valid: validation.valid,
          reason: validation.reason,
          conflictEntity: validation.conflictEntity,
        };
        return { cursor: validation.valid ? 'copy' : 'not-allowed', hit: targetRailHit };
      }

      this._preview = {
        mallet: activeMallet,
        rail: null,
        t: 0.5,
        anchor: { x, y },
        valid: null,
        reason: '',
        conflictEntity: null,
      };
    } else {
      this._preview = null;
    }

    const hit = this._findTopEntityAt(x, y);
    if (hit) {
      hit.entity.hovered = true;
      return { cursor: 'pointer', hit };
    }
    return { cursor: 'default', hit: null };
  }

  /**
   * Handle pointer press at logical stage coordinates.
   * @param {number} x
   * @param {number} y
   * @param {{ shiftKey?: boolean, button?: number }} [options]
   * @returns {object | null}
   */
  handlePointerDown(x, y, { shiftKey = false, button = 0 } = {}) {
    this._pointerPos = { x, y };
    const hit = this._findTopEntityAt(x, y);

    // Right-click or Shift+Click on a MalletNode flips its polarity cleanly
    if (hit && hit.kind === 'mallet' && (button === 2 || shiftKey)) {
      const res = this._connectionSystem.toggleMalletPolarity(hit.entity);
      this._vfx.spawnConnectionBurst(hit.entity.x, hit.entity.y, res.valid ? 'valid' : 'invalid');
      return hit;
    }

    if (button === 2) {
      this._clearSelection();
      return null;
    }

    // If a mallet is currently armed and user didn't click another mallet/rotor,
    // clicking a rail or rail-node connects/adjusts the armed mallet there
    if (this._selectedMallet && (!hit || (hit.kind !== 'mallet' && hit.kind !== 'rotor'))) {
      const railTarget = this._findRailTargetAt(x, y);
      if (railTarget) {
        const res = this._commitMalletConnection(
          this._selectedMallet,
          railTarget.rail,
          railTarget.t
        );
        if (res.valid) {
          this._clearSelection();
        }
        return railTarget;
      }
    }

    if (!hit) {
      this._clearSelection();
      return null;
    }

    if (hit.kind === 'mallet') {
      this._selectMallet(hit.entity);
      this._draggingMallet = hit.entity;
      this._dragStart = { x, y };
      this._hasDragged = false;
      this._triggerMalletStrike(hit.entity);
    } else if (hit.kind === 'node') {
      const res = this._connectionSystem.toggleChargedNodePolarity(hit.entity);
      this._vfx.spawnConnectionBurst(hit.entity.x, hit.entity.y, res.valid ? 'valid' : 'invalid');
      if (res.valid) {
        this._emitOnConnectedRails(hit.entity.id);
      }
    } else if (hit.kind === 'rotor') {
      this._triggerRotorInteraction(hit.entity, !shiftKey);
    } else if (hit.kind === 'rail') {
      this._triggerRailInteraction(hit.entity, hit.railResult.t, shiftKey);
    }

    return hit;
  }

  /**
   * Handle pointer release to finalize drag-and-drop rail connection/adjustment.
   * @param {number} x
   * @param {number} y
   */
  handlePointerUp(x, y) {
    if (!this._draggingMallet) return;

    const mallet = this._draggingMallet;
    const dragged = this._hasDragged;
    this._draggingMallet = null;
    this._dragStart = null;
    this._hasDragged = false;

    if (!dragged) return;

    const railTarget = this._findRailTargetAt(x, y);
    if (railTarget) {
      this._commitMalletConnection(mallet, railTarget.rail, railTarget.t);
    }
    this._clearSelection();
    this._preview = null;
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
        chargePolarity: index % 2 === 0 ? 1 : -1,
      });
    });
  }

  _selectMallet(mallet) {
    this._clearSelection();
    this._selectedMallet = mallet;
    mallet.selected = true;
  }

  _clearSelection() {
    if (this._selectedMallet) {
      this._selectedMallet.selected = false;
      this._selectedMallet = null;
    }
    this._preview = null;
  }

  _commitMalletConnection(mallet, rail, t) {
    const clampedT = Math.max(0.08, Math.min(0.92, t));
    const anchor = rail.samplePosition(clampedT);
    const result = this._connectionSystem.connectMalletToRail(mallet, rail, clampedT);

    this._vfx.spawnConnectionBurst(anchor.x, anchor.y, result.valid ? 'valid' : 'invalid');
    if (result.valid) {
      this._vfx.spawnPulse(rail, clampedT, rail.flowDirection);
    }
    return result;
  }

  _findRailTargetAt(x, y) {
    // Check if pointer is over a ChargedNode belonging to a rail first
    for (const node of this._electricalNetwork.getNodes()) {
      if (node.containsPoint(x, y)) {
        const ownerRail = this._electricalNetwork
          .getRails()
          .find((rail) => rail.connectedNodeIds.includes(node.id));
        if (ownerRail) {
          const hit = ownerRail.hitTestPoint(node.x, node.y);
          return {
            rail: ownerRail,
            t: hit.t,
            anchor: ownerRail.samplePosition(hit.t),
          };
        }
      }
    }

    let bestRail = null;
    let bestResult = null;
    for (const rail of this._electricalNetwork.getRails()) {
      const res = rail.hitTestPoint(x, y);
      if (res.hit && (!bestResult || res.distance < bestResult.distance)) {
        bestRail = rail;
        bestResult = res;
      }
    }

    if (!bestRail) return null;
    const clampedT = Math.max(0.08, Math.min(0.92, bestResult.t));
    return {
      rail: bestRail,
      t: clampedT,
      anchor: bestRail.samplePosition(clampedT),
    };
  }

  _findTopEntityAt(x, y) {
    for (const mallet of this._malletNodes) {
      if (mallet.containsPoint(x, y)) {
        return { kind: 'mallet', entity: mallet };
      }
    }

    for (const node of this._electricalNetwork.getNodes()) {
      if (node.containsPoint(x, y)) {
        return { kind: 'node', entity: node };
      }
    }

    const rotors = this._mechanicalRotors.getRotors();
    for (let i = 0; i < rotors.length; i += 1) {
      if (rotors[i].containsPoint(x, y)) {
        return { kind: 'rotor', entity: rotors[i] };
      }
    }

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

  _triggerMalletStrike(mallet) {
    mallet.strike(1);
    if (mallet.connectedRailId) {
      const rail = this._electricalNetwork.getRails().find((r) => r.id === mallet.connectedRailId);
      if (rail) {
        rail.triggerSurge(false);
        this._vfx.spawnPulse(rail, mallet.railProgress, rail.flowDirection);
      }
    }
  }

  _triggerRotorInteraction(rotor, reverseDirection) {
    rotor.applyTorque(reverseDirection);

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

  _renderConnectionPreview(ctx) {
    if (!this._preview) return;
    const { mallet, anchor, valid, conflictEntity } = this._preview;

    ctx.save();
    let strokeColor = 'rgba(226, 184, 122, 0.55)';
    if (valid === true) {
      strokeColor = 'rgba(52, 211, 153, 0.9)';
    } else if (valid === false) {
      strokeColor = 'rgba(248, 113, 113, 0.92)';
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = valid === null ? 1.6 : 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(mallet.x, mallet.y);
    ctx.lineTo(anchor.x, anchor.y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (valid !== null) {
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (valid === false && conflictEntity) {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.95)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(conflictEntity.x, conflictEntity.y, (conflictEntity.radius || 16) + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderFeedbackBanner(ctx) {
    const feedback = this._connectionSystem.activeFeedback;
    if (!feedback) return;

    const cx = STAGE_CONFIG.logicalWidth / 2;
    const y = 78;
    const alpha = Math.min(1, feedback.timer * 1.4);
    const isValid = feedback.kind === 'valid';

    ctx.save();
    ctx.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
    const textWidth = ctx.measureText(feedback.message).width;
    const pillWidth = textWidth + 38;
    const pillHeight = 28;

    ctx.fillStyle = `rgba(11, 14, 21, ${0.88 * alpha})`;
    ctx.strokeStyle = isValid
      ? `rgba(52, 211, 153, ${0.72 * alpha})`
      : `rgba(248, 113, 113, ${0.78 * alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - pillWidth / 2, y - pillHeight / 2, pillWidth, pillHeight, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isValid
      ? `rgba(110, 231, 183, ${alpha})`
      : `rgba(252, 165, 165, ${alpha})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${isValid ? '✓' : '✕'}  ${feedback.message}`, cx, y + 0.5);
    ctx.restore();
  }
}

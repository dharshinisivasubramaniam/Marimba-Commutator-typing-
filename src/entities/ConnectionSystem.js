/**
 * Core DC electrical connection solver & validator.
 *
 * Enforces:
 * - Continuous unidirectional DC flow (+1 -> -1) across connected rails.
 * - Prevention of two identically charged nodes occupying the same rail.
 * - Real-time connection preview validation and structured visual feedback state.
 */
export class ConnectionSystem {
  /**
   * @param {object} options
   * @param {import('./MalletNode.js').MalletNode[]} options.malletNodes
   * @param {import('./ElectricalRail.js').ElectricalRail[]} options.rails
   * @param {import('./ChargedNode.js').ChargedNode[]} options.chargedNodes
   */
  constructor({ malletNodes, rails, chargedNodes }) {
    this._malletNodes = malletNodes;
    this._rails = rails;
    this._chargedNodes = chargedNodes;

    this._railById = new Map(rails.map((rail) => [rail.id, rail]));
    this._nodeById = new Map(chargedNodes.map((node) => [node.id, node]));

    /** @type {{ kind: 'valid' | 'invalid', message: string, timer: number, x: number, y: number } | null} */
    this._feedback = null;

    this._seedDefaultConnections();
    this._recomputeAllRailsDcFlow();
  }

  /** @returns {{ kind: 'valid' | 'invalid', message: string, timer: number, x: number, y: number } | null} */
  get activeFeedback() {
    return this._feedback;
  }

  /**
   * Get all polarized occupants (connected MalletNodes and polarized ChargedNodes) on a rail.
   * @param {import('./ElectricalRail.js').ElectricalRail} rail
   * @returns {Array<{ kind: 'mallet' | 'charged', id: string, label: string, polarity: 1 | -1, t: number, entity: object }>}
   */
  getRailOccupants(rail) {
    const occupants = [];

    for (const mallet of this._malletNodes) {
      if (mallet.connectedRailId === rail.id) {
        occupants.push({
          kind: 'mallet',
          id: mallet.id,
          label: mallet.noteLabel,
          polarity: mallet.chargePolarity,
          t: mallet.railProgress,
          entity: mallet,
        });
      }
    }

    for (const nodeId of rail.connectedNodeIds) {
      const node = this._nodeById.get(nodeId);
      if (node && node.polarity !== 0) {
        const hit = rail.hitTestPoint(node.x, node.y);
        occupants.push({
          kind: 'charged',
          id: node.id,
          label: node.id,
          polarity: node.polarity,
          t: hit.t,
          entity: node,
        });
      }
    }

    return occupants;
  }

  /**
   * Validate whether a MalletNode can connect to (or remain on) a target rail.
   * Rejects if another node with identical charge polarity already occupies that rail.
   * @param {import('./MalletNode.js').MalletNode} mallet
   * @param {import('./ElectricalRail.js').ElectricalRail} rail
   * @returns {{ valid: boolean, reason: string, conflictEntity: object | null }}
   */
  validateMalletConnection(mallet, rail) {
    const occupants = this.getRailOccupants(rail);
    const conflict = occupants.find(
      (occ) => occ.id !== mallet.id && occ.polarity === mallet.chargePolarity
    );

    if (conflict) {
      const sign = mallet.chargePolarity > 0 ? '+' : '−';
      return {
        valid: false,
        reason: `Blocked: ${rail.id} already holds a (${sign}) node (${conflict.label})`,
        conflictEntity: conflict.entity,
      };
    }

    return {
      valid: true,
      reason: mallet.connectedRailId === rail.id
        ? `Adjusted ${mallet.noteLabel} along ${rail.id}`
        : `Connected ${mallet.noteLabel} (${mallet.chargePolarity > 0 ? '+' : '−'}) to ${rail.id}`,
      conflictEntity: null,
    };
  }

  /**
   * Validate whether flipping/setting a ChargedNode's polarity is allowed across all rails it belongs to.
   * @param {import('./ChargedNode.js').ChargedNode} node
   * @param {1 | -1} nextPolarity
   * @returns {{ valid: boolean, reason: string, conflictRail: object | null, conflictEntity: object | null }}
   */
  validateChargedNodePolarity(node, nextPolarity) {
    for (const rail of this._rails) {
      if (!rail.connectedNodeIds.includes(node.id)) continue;
      const occupants = this.getRailOccupants(rail);
      const conflict = occupants.find(
        (occ) => occ.id !== node.id && occ.polarity === nextPolarity
      );
      if (conflict) {
        const sign = nextPolarity > 0 ? '+' : '−';
        return {
          valid: false,
          reason: `Blocked: ${rail.id} already holds a (${sign}) node (${conflict.label})`,
          conflictRail: rail,
          conflictEntity: conflict.entity,
        };
      }
    }

    return {
      valid: true,
      reason: `Node ${node.id} polarized (${nextPolarity > 0 ? '+' : '−'})`,
      conflictRail: null,
      conflictEntity: null,
    };
  }

  /**
   * Connect or adjust a MalletNode on a target rail at normalized progress `t`.
   * @param {import('./MalletNode.js').MalletNode} mallet
   * @param {import('./ElectricalRail.js').ElectricalRail} rail
   * @param {number} progress
   * @returns {{ valid: boolean, reason: string }}
   */
  connectMalletToRail(mallet, rail, progress) {
    const check = this.validateMalletConnection(mallet, rail);
    const anchor = rail.samplePosition(progress);

    if (!check.valid) {
      mallet.triggerFeedback('invalid');
      rail.triggerFeedback('invalid');
      if (check.conflictEntity && typeof check.conflictEntity.triggerFeedback === 'function') {
        check.conflictEntity.triggerFeedback('invalid');
      }
      this._setFeedback('invalid', check.reason, anchor.x, anchor.y);
      return { valid: false, reason: check.reason };
    }

    const previousRailId = mallet.connectedRailId;
    mallet.setRailConnection(rail.id, progress);
    mallet.strike(0.85);
    mallet.triggerFeedback('valid');
    rail.triggerFeedback('valid');
    rail.triggerSurge(false);

    if (previousRailId && previousRailId !== rail.id) {
      const prevRail = this._railById.get(previousRailId);
      if (prevRail) {
        this._recomputeRailDcFlow(prevRail);
      }
    }

    this._recomputeRailDcFlow(rail);
    this._setFeedback('valid', check.reason, anchor.x, anchor.y);
    return { valid: true, reason: check.reason };
  }

  /**
   * Adjust a MalletNode's polarity (+1 <-> -1) while validating against its current rail.
   * @param {import('./MalletNode.js').MalletNode} mallet
   * @returns {{ valid: boolean, reason: string }}
   */
  toggleMalletPolarity(mallet) {
    const nextPolarity = mallet.chargePolarity > 0 ? -1 : 1;

    if (mallet.connectedRailId) {
      const rail = this._railById.get(mallet.connectedRailId);
      if (rail) {
        const occupants = this.getRailOccupants(rail);
        const conflict = occupants.find(
          (occ) => occ.id !== mallet.id && occ.polarity === nextPolarity
        );
        if (conflict) {
          const sign = nextPolarity > 0 ? '+' : '−';
          const reason = `Polarity blocked: ${rail.id} already has a (${sign}) node (${conflict.label})`;
          mallet.triggerFeedback('invalid');
          rail.triggerFeedback('invalid');
          if (typeof conflict.entity.triggerFeedback === 'function') {
            conflict.entity.triggerFeedback('invalid');
          }
          this._setFeedback('invalid', reason, mallet.x, mallet.y);
          return { valid: false, reason };
        }
      }
    }

    mallet.chargePolarity = nextPolarity;
    mallet.triggerFeedback('valid');
    mallet.strike(0.75);

    if (mallet.connectedRailId) {
      const rail = this._railById.get(mallet.connectedRailId);
      if (rail) {
        rail.triggerFeedback('valid');
        this._recomputeRailDcFlow(rail);
      }
    }

    const sign = nextPolarity > 0 ? '+' : '−';
    const reason = `Adjusted ${mallet.noteLabel} polarity to (${sign})`;
    this._setFeedback('valid', reason, mallet.x, mallet.y);
    return { valid: true, reason };
  }

  /**
   * Attempt to polarize or flip a ChargedNode on its rail(s) without violating same-charge rules.
   * @param {import('./ChargedNode.js').ChargedNode} node
   * @returns {{ valid: boolean, reason: string }}
   */
  toggleChargedNodePolarity(node) {
    const nextPolarity = node.polarity === 0
      ? (node.tone === 'cyan' ? -1 : 1)
      : (node.polarity > 0 ? -1 : 1);

    const check = this.validateChargedNodePolarity(node, nextPolarity);
    if (!check.valid) {
      node.triggerFeedback('invalid');
      if (check.conflictRail) {
        check.conflictRail.triggerFeedback('invalid');
      }
      if (check.conflictEntity && typeof check.conflictEntity.triggerFeedback === 'function') {
        check.conflictEntity.triggerFeedback('invalid');
      }
      this._setFeedback('invalid', check.reason, node.x, node.y);
      return { valid: false, reason: check.reason };
    }

    node.triggerCharge(nextPolarity);
    for (const rail of this._rails) {
      if (rail.connectedNodeIds.includes(node.id)) {
        rail.triggerFeedback('valid');
        this._recomputeRailDcFlow(rail);
      }
    }
    this._setFeedback('valid', check.reason, node.x, node.y);
    return { valid: true, reason: check.reason };
  }

  /**
   * Advance feedback banner timer and ensure steady DC state.
   * @param {number} dt
   */
  update(dt) {
    if (this._feedback) {
      this._feedback.timer -= dt;
      if (this._feedback.timer <= 0) {
        this._feedback = null;
      }
    }
  }

  /**
   * Establish an initial valid DC configuration across the stage rails.
   */
  _seedDefaultConnections() {
    const presets = [
      { malletId: 'mallet-c4', railId: 'feeder-left-stage', t: 0.28 },
      { malletId: 'mallet-d4', railId: 'feeder-left-stage', t: 0.72 },
      { malletId: 'mallet-e4', railId: 'arc-inner', t: 0.5 },
      { malletId: 'mallet-g4', railId: 'feeder-right-stage', t: 0.28 },
      { malletId: 'mallet-a4', railId: 'feeder-right-stage', t: 0.72 },
      { malletId: 'mallet-c5', railId: 'parapet-bus', t: 0.5 },
    ];

    for (const preset of presets) {
      const mallet = this._malletNodes.find((m) => m.id === preset.malletId);
      if (mallet && this._railById.has(preset.railId)) {
        mallet.setRailConnection(preset.railId, preset.t);
      }
    }
  }

  _recomputeAllRailsDcFlow() {
    for (const rail of this._rails) {
      this._recomputeRailDcFlow(rail);
    }
  }

  _recomputeRailDcFlow(rail) {
    const occupants = this.getRailOccupants(rail);
    const posNode = occupants.find((occ) => occ.polarity > 0);
    const negNode = occupants.find((occ) => occ.polarity < 0);

    // Maintain continuous unidirectional DC flow (+ -> - when paired, or steady outward/inward DC)
    if (posNode && negNode) {
      rail.flowDirection = negNode.t >= posNode.t ? 1 : -1;
      rail.dcCircuitClosed = true;
      rail.targetVoltage = Math.max(rail.targetVoltage, 0.88);
    } else if (posNode) {
      rail.flowDirection = posNode.t <= 0.5 ? 1 : -1;
      rail.dcCircuitClosed = false;
      rail.targetVoltage = Math.max(rail.targetVoltage, 0.72);
    } else if (negNode) {
      rail.flowDirection = negNode.t >= 0.5 ? 1 : -1;
      rail.dcCircuitClosed = false;
      rail.targetVoltage = Math.max(rail.targetVoltage, 0.72);
    } else {
      rail.dcCircuitClosed = false;
      rail.targetVoltage = 0.62;
    }

    rail.active = true;
  }

  _setFeedback(kind, message, x, y) {
    this._feedback = {
      kind,
      message,
      timer: 2.6,
      x,
      y,
    };
  }
}

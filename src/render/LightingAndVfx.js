import { AMPHITHEATER_LAYOUT, STAGE_CONFIG, THEME } from '../core/config.js';

/**
 * Manages volumetric stage lighting, travelling rail current pulses,
 * commutator brush micro-sparks, atmospheric dust motes, and subtle vignette framing.
 */
export class LightingAndVfx {
  /**
   * @param {object} options
   * @param {import('./ElectricalNetwork.js').ElectricalNetwork} options.electricalNetwork
   * @param {import('./MechanicalRotors.js').MechanicalRotors} options.mechanicalRotors
   */
  constructor({ electricalNetwork, mechanicalRotors }) {
    this._width = STAGE_CONFIG.logicalWidth;
    this._height = STAGE_CONFIG.logicalHeight;
    this._cx = AMPHITHEATER_LAYOUT.centerX;
    this._cy = AMPHITHEATER_LAYOUT.focalY;

    this._electricalNetwork = electricalNetwork;
    this._mechanicalRotors = mechanicalRotors;

    this._pulses = this._createInitialPulses();
    this._motes = this._createDustMotes(32);
    this._sparks = [];
    this._bursts = [];
    this._sparkCooldown = 0;
    this._nodeBoosts = new Map();
  }

  /** @returns {Map<string, number>} Active node glow boosts keyed by node id. */
  getNodeBoosts() {
    return this._nodeBoosts;
  }

  /**
   * Spawn a transient surge pulse along a specific rail.
   * @param {import('../entities/ElectricalRail.js').ElectricalRail} rail
   * @param {number} [progress]
   * @param {number} [direction]
   */
  spawnPulse(rail, progress = 0.5, direction = rail.flowDirection) {
    if (!rail || this._pulses.length >= 28) return;
    this._pulses.push({
      rail,
      progress: Math.max(0, Math.min(1, progress)),
      speed: rail.kind === 'arc' ? 0.28 : 0.48,
      direction,
      transient: true,
      life: 1.8,
    });
  }

  /**
   * Spawn an expanding ring burst for valid or invalid connection feedback.
   * @param {number} x
   * @param {number} y
   * @param {'valid' | 'invalid'} kind
   */
  spawnConnectionBurst(x, y, kind) {
    if (this._bursts.length >= 16) {
      this._bursts.shift();
    }
    this._bursts.push({
      x,
      y,
      kind,
      age: 0,
      life: kind === 'valid' ? 0.55 : 0.65,
      maxRadius: kind === 'valid' ? 38 : 32,
    });
  }

  /**
   * Advance pulses, sparks, and drifting dust motes.
   * @param {number} dt Fixed timestep delta in seconds
   */
  update(dt) {
    this._updatePulses(dt);
    this._updateNodeBoosts();
    this._updateMotes(dt);
    this._updateBrushSparks(dt);
    this._updateBursts(dt);
  }

  /**
   * Render pre-foreground resonance waves and rail energy pulses.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   */
  renderStageEffects(ctx, phase) {
    this._drawStageResonanceRings(ctx, phase);
    this._drawRailPulses(ctx);
  }

  /**
   * Render atmospheric spotlights, dynamo rim glows, brush sparks, dust motes, and vignette.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} phase
   */
  renderAtmosphereAndLighting(ctx, phase) {
    this._drawDynamoGlows(ctx, phase);
    this._drawCommutatorFloorPool(ctx, phase);
    this._drawBrushSparks(ctx);
    this._drawConnectionBursts(ctx);
    this._drawVolumetricSpotlights(ctx, phase);
    this._drawDustMotes(ctx);
    this._drawVignette(ctx);
  }

  _createInitialPulses() {
    const rails = this._electricalNetwork.getRails();
    const pulses = [];

    rails.forEach((rail, index) => {
      const count = rail.kind === 'arc' ? 2 : 1;
      for (let i = 0; i < count; i += 1) {
        pulses.push({
          rail,
          progress: (index * 0.23 + i * 0.5) % 1,
          speed: rail.kind === 'arc' ? 0.16 : 0.28,
          direction: index % 2 === 0 ? 1 : -1,
        });
      }
    });

    return pulses;
  }

  _createDustMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: 180 + ((i * 97) % 920),
        y: 90 + ((i * 73) % 520),
        radius: 0.9 + (i % 3) * 0.55,
        vx: -4 + (i % 5) * 2,
        vy: -8 - (i % 4) * 3,
        alpha: 0.14 + (i % 4) * 0.06,
        twinkleOffset: i * 0.9,
      });
    }
    return motes;
  }

  _updatePulses(dt) {
    for (let i = this._pulses.length - 1; i >= 0; i -= 1) {
      const pulse = this._pulses[i];
      if (!pulse.rail.active) continue;

      // Ambient and transient DC pulses follow the rail's continuous DC flow direction
      const dir = pulse.rail.flowDirection;
      const speedScale = 0.65 + pulse.rail.voltage * 0.75;
      pulse.progress += pulse.speed * speedScale * dir * dt;

      if (pulse.transient) {
        pulse.life -= dt;
        if (pulse.life <= 0 || pulse.progress > 1 || pulse.progress < 0) {
          this._pulses.splice(i, 1);
          continue;
        }
      } else {
        if (pulse.progress > 1) pulse.progress -= 1;
        if (pulse.progress < 0) pulse.progress += 1;
      }
    }
  }

  _updateNodeBoosts() {
    this._nodeBoosts.clear();
    const nodes = this._electricalNetwork.getNodes();
    const hitRadiusSq = 34 * 34;

    for (const pulse of this._pulses) {
      if (!pulse.rail.active) continue;
      const pos = pulse.rail.samplePosition(pulse.progress);
      for (const node of nodes) {
        const dx = pos.x - node.x;
        const dy = pos.y - node.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < hitRadiusSq) {
          const strength = 1 - Math.sqrt(distSq) / 34;
          const prev = this._nodeBoosts.get(node.id) || 0;
          if (strength > prev) {
            this._nodeBoosts.set(node.id, strength);
          }
          if (strength > 0.45) {
            node.receivePulse(strength * 0.55);
          }
        }
      }
    }
  }

  _updateMotes(dt) {
    for (const mote of this._motes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;

      if (mote.y < 60) {
        mote.y = this._height - 90;
      }
      if (mote.x < 120) {
        mote.x = this._width - 120;
      } else if (mote.x > this._width - 120) {
        mote.x = 120;
      }
    }
  }

  _updateBrushSparks(dt) {
    for (let i = this._sparks.length - 1; i >= 0; i -= 1) {
      const spark = this._sparks[i];
      spark.age += dt;
      if (spark.age >= spark.life) {
        this._sparks.splice(i, 1);
      } else {
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
      }
    }

    this._sparkCooldown -= dt;
    if (this._sparkCooldown <= 0 && this._sparks.length < 14) {
      this._sparkCooldown = 0.09 + Math.random() * 0.14;
      const contacts = this._mechanicalRotors.getBrushContacts();
      const contact = contacts[Math.floor(Math.random() * contacts.length)];
      const tangentAngle = contact.angle + Math.PI / 2 + (Math.random() - 0.5) * 0.7;
      const speed = 26 + Math.random() * 44;

      this._sparks.push({
        x: contact.x,
        y: contact.y,
        vx: Math.cos(tangentAngle) * speed,
        vy: Math.sin(tangentAngle) * speed * 0.55 - 8,
        age: 0,
        life: 0.16 + Math.random() * 0.16,
        cyan: Math.random() > 0.45,
      });
    }
  }

  _drawStageResonanceRings(ctx, phase) {
    const cx = this._cx;
    const cy = this._cy + 6;

    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      const t = (phase * 0.18 + i * 0.33) % 1;
      const rx = 152 + t * 114;
      const ry = rx * 0.47;
      const alpha = (1 - t) * 0.15;

      ctx.strokeStyle = i % 2 === 0
        ? `rgba(110, 231, 249, ${alpha})`
        : `rgba(226, 184, 122, ${alpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRailPulses(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const pulse of this._pulses) {
      if (!pulse.rail.active) continue;
      const isCyan = pulse.rail.color === THEME.electricCyan;
      const tailSteps = 4;

      for (let s = tailSteps; s >= 0; s -= 1) {
        const dir = pulse.rail.flowDirection;
        const offset = s * 0.014 * dir;
        let t = pulse.progress - offset;
        if (t < 0) t += 1;
        if (t > 1) t -= 1;

        const pos = pulse.rail.samplePosition(t);
        const factor = 1 - s / (tailSteps + 1);
        const radius = 2.2 + factor * 3.4;

        const grad = ctx.createRadialGradient(pos.x, pos.y, 0.5, pos.x, pos.y, radius * 2.4);
        grad.addColorStop(
          0,
          isCyan
            ? `rgba(210, 250, 255, ${0.75 * factor})`
            : `rgba(255, 234, 188, ${0.75 * factor})`
        );
        grad.addColorStop(
          0.45,
          isCyan
            ? `rgba(110, 231, 249, ${0.35 * factor})`
            : `rgba(226, 184, 122, ${0.35 * factor})`
        );
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawDynamoGlows(ctx, phase) {
    const { leftDynamo, rightDynamo } = AMPHITHEATER_LAYOUT;
    const pulse = 0.85 + Math.sin(phase * 1.8) * 0.15;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dynamo of [leftDynamo, rightDynamo]) {
      const grad = ctx.createRadialGradient(
        dynamo.x,
        dynamo.y,
        6,
        dynamo.x,
        dynamo.y,
        dynamo.radius * 1.45
      );
      grad.addColorStop(0, `rgba(110, 231, 249, ${0.14 * pulse})`);
      grad.addColorStop(0.5, `rgba(226, 184, 122, ${0.07 * pulse})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(dynamo.x, dynamo.y, dynamo.radius * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCommutatorFloorPool(ctx, phase) {
    const cx = this._cx;
    const cy = this._cy + 6;
    const breathe = 1 + Math.sin(phase * 1.3) * 0.05;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    ctx.scale(1, 0.48);

    const pool = ctx.createRadialGradient(0, 0, 10, 0, 0, 220 * breathe);
    pool.addColorStop(0, 'rgba(110, 231, 249, 0.14)');
    pool.addColorStop(0.42, 'rgba(226, 184, 122, 0.09)');
    pool.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, 220 * breathe, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _updateBursts(dt) {
    for (let i = this._bursts.length - 1; i >= 0; i -= 1) {
      const burst = this._bursts[i];
      burst.age += dt;
      if (burst.age >= burst.life) {
        this._bursts.splice(i, 1);
      }
    }
  }

  _drawConnectionBursts(ctx) {
    if (this._bursts.length === 0) return;

    ctx.save();
    for (const burst of this._bursts) {
      const progress = burst.age / burst.life;
      const alpha = (1 - progress) * 0.85;
      const radius = 8 + progress * burst.maxRadius;

      ctx.strokeStyle = burst.kind === 'valid'
        ? `rgba(52, 211, 153, ${alpha})`
        : `rgba(248, 113, 113, ${alpha})`;
      ctx.lineWidth = burst.kind === 'valid' ? 2.2 : 2.6;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (burst.kind === 'invalid') {
        const arm = 7 * (1 - progress * 0.35);
        ctx.beginPath();
        ctx.moveTo(burst.x - arm, burst.y - arm);
        ctx.lineTo(burst.x + arm, burst.y + arm);
        ctx.moveTo(burst.x + arm, burst.y - arm);
        ctx.lineTo(burst.x - arm, burst.y + arm);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawBrushSparks(ctx) {
    if (this._sparks.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const spark of this._sparks) {
      const lifeRatio = 1 - spark.age / spark.life;
      ctx.fillStyle = spark.cyan
        ? `rgba(180, 248, 255, ${lifeRatio * 0.85})`
        : `rgba(255, 218, 148, ${lifeRatio * 0.85})`;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 1.8 * lifeRatio + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawVolumetricSpotlights(ctx, phase) {
    const sway = Math.sin(phase * 0.42) * 24;
    const beams = [
      { originX: this._cx - 330, targetX: this._cx - 48 + sway, warm: true },
      { originX: this._cx + 330, targetX: this._cx + 48 - sway, warm: true },
      { originX: this._cx, targetX: this._cx, warm: false },
    ];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const beam of beams) {
      const grad = ctx.createLinearGradient(beam.originX, -30, beam.targetX, this._cy + 65);
      if (beam.warm) {
        grad.addColorStop(0, 'rgba(255, 222, 173, 0.11)');
        grad.addColorStop(0.55, 'rgba(226, 184, 122, 0.045)');
        grad.addColorStop(1, 'rgba(226, 184, 122, 0)');
      } else {
        grad.addColorStop(0, 'rgba(110, 231, 249, 0.08)');
        grad.addColorStop(0.6, 'rgba(110, 231, 249, 0.025)');
        grad.addColorStop(1, 'rgba(110, 231, 249, 0)');
      }

      const spread = beam.warm ? 168 : 132;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(beam.originX - 22, -20);
      ctx.lineTo(beam.originX + 22, -20);
      ctx.lineTo(beam.targetX + spread, this._cy + 70);
      ctx.lineTo(beam.targetX - spread, this._cy + 70);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  _drawDustMotes(ctx) {
    ctx.save();
    for (const mote of this._motes) {
      ctx.fillStyle = `rgba(246, 232, 208, ${mote.alpha})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawVignette(ctx) {
    ctx.save();
    const vignette = ctx.createRadialGradient(
      this._cx,
      this._height * 0.52,
      this._width * 0.28,
      this._cx,
      this._height * 0.5,
      this._width * 0.64
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(4, 5, 9, 0.56)');

    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this._width, this._height);
    ctx.restore();
  }
}

/**
 * Geometry and collision boundary helpers in 1280x720 logical stage coordinates.
 */

/**
 * Test whether a point lies inside a circular boundary.
 * @param {number} px
 * @param {number} py
 * @param {{ x: number, y: number, radius: number }} circle
 * @returns {{ hit: boolean, distance: number }}
 */
export function hitTestCircle(px, py, circle) {
  const dx = px - circle.x;
  const dy = py - circle.y;
  const distSq = dx * dx + dy * dy;
  const radiusSq = circle.radius * circle.radius;
  return {
    hit: distSq <= radiusSq,
    distance: Math.sqrt(distSq),
  };
}

/**
 * Test whether a point lies inside an axis-aligned elliptical boundary.
 * @param {number} px
 * @param {number} py
 * @param {{ x: number, y: number, rx: number, ry: number }} ellipse
 * @returns {{ hit: boolean, normalizedDistance: number }}
 */
export function hitTestEllipse(px, py, ellipse) {
  const nx = (px - ellipse.x) / ellipse.rx;
  const ny = (py - ellipse.y) / ellipse.ry;
  const normSq = nx * nx + ny * ny;
  return {
    hit: normSq <= 1,
    normalizedDistance: Math.sqrt(normSq),
  };
}

/**
 * Find the closest point on a line segment AB to point P.
 * @param {number} px
 * @param {number} py
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @returns {{ x: number, y: number, t: number, distance: number }}
 */
export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return {
    x: cx,
    y: cy,
    t,
    distance: Math.hypot(px - cx, py - cy),
  };
}

/**
 * Test whether a point lies within `hitRadius` of an elliptical arc rail.
 * Samples the arc cleanly to return both hit boolean and normalized rail progress `t`.
 * @param {number} px
 * @param {number} py
 * @param {{ cx: number, cy: number, rx: number, ry: number, startAngle: number, endAngle: number, hitRadius: number }} arc
 * @returns {{ hit: boolean, distance: number, t: number, closestPoint: { x: number, y: number } }}
 */
export function hitTestEllipticalArc(px, py, arc) {
  const samples = 40;
  let bestDist = Infinity;
  let bestT = 0;
  let bestPoint = { x: arc.cx, y: arc.cy };

  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const angle = arc.startAngle + (arc.endAngle - arc.startAngle) * t;
    const sx = arc.cx + Math.cos(angle) * arc.rx;
    const sy = arc.cy + Math.sin(angle) * arc.ry;
    const dist = Math.hypot(px - sx, py - sy);
    if (dist < bestDist) {
      bestDist = dist;
      bestT = t;
      bestPoint = { x: sx, y: sy };
    }
  }

  return {
    hit: bestDist <= arc.hitRadius,
    distance: bestDist,
    t: bestT,
    closestPoint: bestPoint,
  };
}

/**
 * Test whether a point lies within `hitRadius` of a polyline rail.
 * @param {number} px
 * @param {number} py
 * @param {Array<{ x: number, y: number }>} points
 * @param {number} hitRadius
 * @returns {{ hit: boolean, distance: number, t: number, closestPoint: { x: number, y: number } }}
 */
export function hitTestPolyline(px, py, points, hitRadius) {
  if (!points || points.length < 2) {
    return { hit: false, distance: Infinity, t: 0, closestPoint: { x: 0, y: 0 } };
  }

  let totalLen = 0;
  const segLengths = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLengths.push(len);
    totalLen += len;
  }

  let bestDist = Infinity;
  let bestT = 0;
  let bestPoint = { x: points[0].x, y: points[0].y };
  let traversed = 0;

  for (let i = 0; i < points.length - 1; i += 1) {
    const res = closestPointOnSegment(
      px,
      py,
      points[i].x,
      points[i].y,
      points[i + 1].x,
      points[i + 1].y
    );
    if (res.distance < bestDist) {
      bestDist = res.distance;
      bestPoint = { x: res.x, y: res.y };
      bestT = totalLen > 0 ? (traversed + segLengths[i] * res.t) / totalLen : 0;
    }
    traversed += segLengths[i];
  }

  return {
    hit: bestDist <= hitRadius,
    distance: bestDist,
    t: bestT,
    closestPoint: bestPoint,
  };
}

/**
 * Check whether two circular boundaries overlap.
 * @param {{ x: number, y: number, radius: number }} a
 * @param {{ x: number, y: number, radius: number }} b
 * @returns {boolean}
 */
export function circlesOverlap(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const minDist = a.radius + b.radius;
  return dx * dx + dy * dy <= minDist * minDist;
}

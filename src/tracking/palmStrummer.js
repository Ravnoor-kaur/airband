// Palm-relative motion makes the thresholds independent of camera resolution and
// less sensitive to hand distance. One attack per stroke; reverse to re-arm.
export function palmPosition(hand) {
  const indices = [0,5,9,13,17], aspect = hand?.aspectRatio || 1;
  const points = indices.map(i => hand?.points?.[i]);
  if (!points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
  const scale = Math.hypot(points[1].x-points[4].x, (points[1].y-points[4].y)/aspect);
  if (scale < 0.015) return null;
  return { x: points.reduce((n,p) => n+p.x,0)/5, y: points.reduce((n,p) => n+p.y,0)/5/aspect,
    screenY: points.reduce((n,p) => n+p.y,0)/5, scale };
}
export function createPalmStrummer({ distance = 0.5, velocity = 1.8, reversal = 0.22, cooldownMs = 170, gapMs = 180, smoothingMs = 35 } = {}) {
  let previous = null, anchor = null, extreme = null, direction = 0, fired = false, lastStrum = -Infinity;
  let sensitivity = 0.5;
  function reset() { previous = null; anchor = null; extreme = null; direction = 0; fired = false; lastStrum = -Infinity; }
  return {
    reset,
    setSensitivity(value) { sensitivity = Math.max(0, Math.min(1,value)); },
    update(point, now) {
      if (!point) { reset(); return null; }
      if (!previous || now - previous.time > gapMs) {
        previous = { ...point, time: now }; anchor = previous; extreme = previous; direction = 0; fired = false; return null;
      }
      if (now <= previous.time) return null;
      const dt = now - previous.time;
      const y = previous.y + (1 - Math.exp(-dt/smoothingMs)) * (point.y-previous.y);
      const sample = { ...point, y, time: now };
      const speed = (y-previous.y)/(dt/1000)/point.scale;
      previous = sample;
      if (!direction) {
        if (Math.abs(y-anchor.y) < reversal*point.scale) return null;
        direction = Math.sign(y-anchor.y); extreme = sample;
      } else if ((y-extreme.y)*direction < -reversal*point.scale) {
        direction *= -1; anchor = extreme; extreme = sample; fired = false;
      } else if ((y-extreme.y)*direction > 0) extreme = sample;
      const multiplier = 1.3 - sensitivity * 0.6;
      if (!fired && (y-anchor.y)*direction >= distance*multiplier*point.scale && speed*direction >= velocity*multiplier) {
        fired = true;
        if (now-lastStrum < cooldownMs) return null;
        lastStrum = now;
        return direction > 0 ? 'down' : 'up';
      }
      return null;
    },
  };
}

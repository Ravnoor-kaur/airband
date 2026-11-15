// Shared helpers every instrument can use.

// Landmark numbers
export const POINTS = {
  WRIST: 0,
  THUMB_TIP: 4,
  INDEX_KNUCKLE: 6, INDEX_TIP: 8,
  MIDDLE_KNUCKLE: 10, MIDDLE_TIP: 12,
  RING_KNUCKLE: 14, RING_TIP: 16,
  PINKY_KNUCKLE: 18, PINKY_TIP: 20,
};

const FINGERS = {
  index: [POINTS.INDEX_TIP, POINTS.INDEX_KNUCKLE],
  middle: [POINTS.MIDDLE_TIP, POINTS.MIDDLE_KNUCKLE],
  ring: [POINTS.RING_TIP, POINTS.RING_KNUCKLE],
  pinky: [POINTS.PINKY_TIP, POINTS.PINKY_KNUCKLE],
};

// Smoothing: blends each point with its previous position to remove jitter.
// Lower SMOOTHING = smoother but slightly laggier. Tune between 0.3 and 0.7.
const SMOOTHING = 0.5;
const previous = new Map(); // side -> points

export function smoothHands(hands) {
  const seen = new Set();
  const out = hands.map((hand) => {
    const prev = previous.get(hand.side);
    const points = prev
      ? (hand.points ?? []).map((p, i) => !p || !prev[i] ? p : ({
          x: prev[i].x + SMOOTHING * (p.x - prev[i].x),
          y: prev[i].y + SMOOTHING * (p.y - prev[i].y),
          z: prev[i].z + SMOOTHING * (p.z - prev[i].z),
        }))
      : (hand.points ?? []);
    previous.set(hand.side, points);
    seen.add(hand.side);
    return { ...hand, points };
  });
  for (const side of previous.keys()) if (!seen.has(side)) previous.delete(side);
  return out;
}

// Speed tracker: make one per fingertip you care about.
// Returns speed in screen-widths per second; positive vy means moving down.
export function makeSpeedTracker() {
  let last = null;
  return (point, now) => {
    if (!last) { last = { ...point, now }; return { vx: 0, vy: 0 }; }
    const dt = Math.max(1, now - last.now) / 1000;
    const v = { vx: (point.x - last.x) / dt, vy: (point.y - last.y) / dt };
    last = { ...point, now };
    return v;
  };
}

// zone = { x, y, w, h } in 0–1 screen units
export function inZone(point, zone) {
  return point.x >= zone.x && point.x <= zone.x + zone.w &&
         point.y >= zone.y && point.y <= zone.y + zone.h;
}

// True when a fingertip is lower on screen than its middle knuckle (finger pressed down).
export function isFingerBent(points, finger) {
  const [tip, knuckle] = FINGERS[finger];
  return points[tip].y > points[knuckle].y;
}

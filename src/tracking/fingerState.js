export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export const SIDES = ['Left', 'Right'];
const JOINTS = { thumb: [1,2,3,4], index: [5,6,7,8], middle: [9,10,11,12], ring: [13,14,15,16], pinky: [17,18,19,20] };
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const valid = p => p && [p.x, p.y, p.z].every(Number.isFinite);
const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
function angle(a, b, c) {
  const ab = distance(a,b), cb = distance(c,b);
  if (ab < 1e-6 || cb < 1e-6) return null;
  return Math.acos(clamp(((a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y)+(a.z-b.z)*(c.z-b.z))/(ab*cb), -1, 1));
}

// World landmarks use meters on all axes. Legacy callers can supply normalized
// points plus aspectRatio: convert y into width units before computing angles.
export function measureFingers(hand) {
  const points = hand?.worldPoints ?? hand?.points?.map(p => p && ({ x: p.x, y: p.y / (hand.aspectRatio || 1), z: p.z ?? 0 }));
  const result = {};
  for (const finger of FINGERS) {
    result[finger] = null;
    const chain = JOINTS[finger].map(i => points?.[i]);
    if (!chain.every(valid)) continue;
    const [a,b,c,d] = chain;
    const first = angle(a,b,c), second = angle(b,c,d);
    if (first === null || second === null) continue;
    const curvature = 1 - (first + second) / (2 * Math.PI);
    if (finger === 'thumb') {
      // Thumb opposition can fold across the palm without a large IP bend.
      const indexBase = points?.[5], pinkyBase = points?.[17];
      if (!valid(indexBase) || !valid(pinkyBase)) continue;
      const palmWidth = distance(indexBase, pinkyBase);
      if (palmWidth < 1e-6) continue;
      result[finger] = Math.max(curvature, clamp(1 - distance(d, pinkyBase) / palmWidth));
    } else {
      const path = distance(a,b) + distance(b,c) + distance(c,d);
      result[finger] = Math.max(curvature, 1 - distance(a,d) / path);
    }
  }
  return result;
}
export function createFingerProfile() { return { thresholds: {}, revision: 0 }; }
export function thresholdFor(profile, side, finger, sensitivity = 0.5) {
  const defaults = finger === 'thumb' ? { press: 0.42, release: 0.24 } : { press: 0.36, release: 0.22 };
  const base = profile.thresholds[`${side}:${finger}`] ?? defaults;
  const offset = (0.5 - sensitivity) * 0.16;
  return { press: clamp(base.press + offset, 0.12, 0.9), release: clamp(base.release + offset, 0.04, 0.8) };
}
function emptyFinger() {
  return { pressed: false, known: false, curl: null, candidate: null, since: 0, lastSeen: -Infinity, sampleTime: -Infinity };
}
export function createFingerState({ profile = createFingerProfile(), pressMs = 60, releaseMs = 40, lossMs = 160, minConfidence = 0.75 } = {}) {
  const state = Object.fromEntries(SIDES.map(side => [side, Object.fromEntries(FINGERS.map(f => [f, emptyFinger()]))]));
  const identities = {};
  let sensitivity = 0.5;
  function reset() {
    for (const side of SIDES) {
      delete identities[side];
      for (const finger of FINGERS) Object.assign(state[side][finger], emptyFinger());
    }
  }
  return {
    state, reset,
    setSensitivity(value) { sensitivity = clamp(value); },
    update(hands, now) {
      for (const side of SIDES) {
        const matches = hands.filter(h => h.side === side && (h.score ?? 1) >= minConfidence);
        const hand = matches.length === 1 ? matches[0] : null;
        if (hand?.id !== undefined && identities[side] !== hand.id) {
          for (const f of FINGERS) Object.assign(state[side][f], emptyFinger());
          identities[side] = hand.id;
        }
        const sampleTime = hand?.frameTime ?? now;
        const fresh = hand && now - sampleTime <= lossMs;
        const measured = fresh ? measureFingers(hand) : null;
        for (const finger of FINGERS) {
          const s = state[side][finger], curl = measured?.[finger];
          s.known = Number.isFinite(curl);
          if (!s.known) {
            s.candidate = null;
            if (now - s.lastSeen > lossMs) { s.pressed = false; s.curl = null; }
            continue;
          }
          if (sampleTime <= s.sampleTime) continue;
          if (sampleTime - s.lastSeen > lossMs) { s.pressed = false; s.candidate = null; }
          s.sampleTime = sampleTime; s.lastSeen = sampleTime; s.curl = curl;
          const thresholds = thresholdFor(profile, side, finger, sensitivity);
          const next = s.pressed ? curl > thresholds.release : curl >= thresholds.press;
          if (next === s.pressed) { s.candidate = null; continue; }
          if (s.candidate !== next) { s.candidate = next; s.since = sampleTime; }
          if (sampleTime - s.since >= (next ? pressMs : releaseMs)) { s.pressed = next; s.candidate = null; }
        }
      }
      return state;
    },
  };
}

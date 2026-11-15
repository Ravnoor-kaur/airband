// Switching is explicitly armed, then consumed once. The classifier owns mappings.
export function allowsGestureSwitch({ instrument, mode } = {}) {
  return !(['piano', 'guitar'].includes(instrument) && mode === 'easy');
}
export function createGestureRouter(mapping, dwellMs = 650, gapMs = 200) {
  let armed = false, candidate = null, since = 0, lastSeen = -Infinity;
  return {
    get armed() { return armed; },
    arm(value, context) { armed = Boolean(value) && allowsGestureSwitch(context); candidate = null; lastSeen = -Infinity; },
    update(labels, now, context) {
      if (!allowsGestureSwitch(context)) { armed = false; candidate = null; return null; }
      if (!armed) return null;
      const targets = [...new Set(labels.map(label => mapping[label]).filter(Boolean))];
      if (targets.length !== 1) { candidate = null; return null; }
      if (candidate !== targets[0] || now - lastSeen > gapMs) { candidate = targets[0]; since = now; }
      lastSeen = now;
      if (now - since < dwellMs) return null;
      armed = false;
      return candidate;
    },
  };
}

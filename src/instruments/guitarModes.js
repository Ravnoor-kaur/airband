import { createGuitar } from './guitarController.js';
import { createFingerState, createFingerProfile, FINGERS } from '../tracking/fingerState.js';
import { createHandIdentity } from '../tracking/handIdentity.js';
import { createPalmStrummer, palmPosition } from '../tracking/palmStrummer.js';
const COUNT_CHORD = { 1: 'C', 2: 'G', 3: 'Am', 4: 'F' };

export function createGuitarModes(output, { profile = createFingerProfile(), poseMs = 250, ...options } = {}) {
  const guitar = createGuitar(output, options), detector = createFingerState({ profile });
  const identity = createHandIdentity(), motion = createPalmStrummer();
  let running = false, mode = 'easy', count = null, candidate = null, since = 0, committed = null;
  let rightTracked = false, rightPosition = null;
  function resetTracking() {
    detector.reset(); identity.reset(); motion.reset(); count = null; candidate = null; committed = null;
    rightTracked = false; rightPosition = null;
  }
  function stop() { guitar.stop(); resetTracking(); running = false; }
  function start() { guitar.start(); resetTracking(); running = true; }
  return {
    start, stop,
    get chord() { return guitar.chord; }, get direction() { return guitar.direction; },
    get lastStrum() { return guitar.lastStrum; },
    get handPosition() { return mode === 'easy' ? rightPosition : guitar.handPosition; },
    getMode: () => mode, getFingerCount: () => count, isRightTracked: () => rightTracked,
    strum: guitar.strum,
    selectChord(next) {
      if (!guitar.selectChord(next)) return false;
      // Manual selection wins over a held pose until the pose changes.
      committed = count; candidate = null; return true;
    },
    setMode(next) {
      if (!['easy','classic'].includes(next) || next === mode) return;
      const resume = running; stop(); mode = next; if (resume) start();
    },
    setSensitivity(value) { guitar.setSensitivity(value); detector.setSensitivity(value); motion.setSensitivity(value); },
    update(hands, now) {
      if (!running) return;
      if (mode === 'classic') { guitar.update(hands,now); return; }
      // Keep the existing chord sustain/release behavior without zone recognition.
      guitar.update([],now);
      const stableHands = identity.update(hands,now), states = detector.update(stableHands,now);
      const left = states.Left;
      count = FINGERS.every(f => left[f].known && left[f].candidate === null)
        ? FINGERS.filter(f => !left[f].pressed).length : null;
      if (!COUNT_CHORD[count]) { candidate = null; committed = null; }
      else if (count !== committed) {
        if (candidate !== count) { candidate = count; since = now; }
        if (now-since >= poseMs) { guitar.selectChord(COUNT_CHORD[count]); committed = count; }
      }
      const right = stableHands.find(h => h.side === 'Right');
      const position = right ? palmPosition(right) : null;
      rightTracked = Boolean(position);
      rightPosition = position ? { x: position.x, y: position.screenY } : null;
      const direction = motion.update(position, right?.frameTime ?? now);
      if (direction) guitar.strum(direction,now);
    },
  };
}

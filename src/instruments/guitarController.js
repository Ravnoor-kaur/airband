export const CHORDS = {
  C: { label: 'C major', notes: ['C4', 'E4', 'G4'] },
  G: { label: 'G major', notes: ['G3', 'B3', 'D4'] },
  Am: { label: 'A minor', notes: ['A3', 'C4', 'E4'] },
  F: { label: 'F major', notes: ['F3', 'A3', 'C4'] },
};
const LABELS = { chord_c: 'C', chord_g: 'G', chord_am: 'Am', chord_f: 'F' };
export const STRUM_ZONE = { x: 0.52, y: 0.3, w: 0.38, h: 0.5 };

export function createGuitar(output, options = {}) {
  const config = { cooldownMs: 170, hysteresis: 0.045, minSpeed: 0.3, gapMs: 180,
    chordDwellMs: 200, sustainMs: 480, getGesture: () => null, ...options };
  let running = false, chord = 'C', direction = null, lastStrum = -Infinity;
  let anchor = null, lastSeen = -Infinity, handPosition = null;
  let candidate = null, candidateSince = 0, candidateLastSeen = -Infinity;
  let sounding = [], releaseAt = Infinity;
  function release() { sounding.forEach(note => output.noteOff(note)); sounding = []; releaseAt = Infinity; }
  function selectChord(next) {
    if (!Object.hasOwn(CHORDS, next)) return false;
    chord = next; candidate = null; return true;
  }
  function strum(nextDirection, now) {
    if (!running || !['up','down'].includes(nextDirection) || now - lastStrum < config.cooldownMs) return false;
    release(); direction = nextDirection; lastStrum = now;
    sounding = [...CHORDS[chord].notes];
    if (direction === 'up') sounding.reverse();
    sounding.forEach(note => output.noteOn(note, 0.55)); releaseAt = now + config.sustainMs; return true;
  }
  function stop() {
    release(); running = false; anchor = null; handPosition = null; candidate = null;
    lastSeen = -Infinity; lastStrum = -Infinity; direction = null;
  }
  return {
    get chord() { return chord; }, get direction() { return direction; },
    get lastStrum() { return lastStrum; }, get handPosition() { return handPosition; },
    selectChord, strum, stop,
    start() { stop(); running = true; },
    setSensitivity(value) { config.minSpeed = 0.6 - Math.max(0, Math.min(1, value)) * 0.5; },
    update(hands, now) {
      if (!running) return;
      if (now >= releaseAt) release();
      const left = hands.find(h => h.side === 'Left');
      const nextChord = left ? LABELS[config.getGesture(left)] : null;
      if (!nextChord) candidate = null;
      else {
        if (candidate !== nextChord || now - candidateLastSeen > config.gapMs) { candidate = nextChord; candidateSince = now; }
        candidateLastSeen = now;
        if (now - candidateSince >= config.chordDwellMs) chord = nextChord;
      }
      const tip = hands.find(h => h.side === 'Right')?.points?.[8];
      handPosition = tip && Number.isFinite(tip.x) && Number.isFinite(tip.y) ? tip : null;
      const z = STRUM_ZONE;
      if (!handPosition || tip.x < z.x || tip.x > z.x + z.w || tip.y < z.y || tip.y > z.y + z.h) { anchor = null; return; }
      if (now - lastSeen > config.gapMs) anchor = null;
      lastSeen = now;
      const center = z.y + z.h / 2;
      const side = tip.y < center - config.hysteresis ? -1 : tip.y > center + config.hysteresis ? 1 : 0;
      if (!side) return;
      if (anchor && anchor.side !== side) {
        const speed = Math.abs(tip.y - anchor.y) / (Math.max(1, now - anchor.time) / 1000);
        if (speed >= config.minSpeed) strum(side > 0 ? 'down' : 'up', now);
      }
      // Consume suppressed crossings too: holding a hand never retriggers it.
      anchor = { side, y: tip.y, time: now };
    },
  };
}

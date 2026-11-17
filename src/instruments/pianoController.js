// Pure interaction controller: coordinates are already mirrored by the tracker.
export const PIANO_SHORTCUTS = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j'];
const NOTES = ['C4','C#4','D4','D#4','E4','F4','F#4','G4','G#4','A4','A#4','B4'];
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const WIDTH = 0.86 / 7;
export const PIANO_KEYS = NOTES.map((note, i) => {
  const black = note.includes('#');
  const position = black ? WHITE.filter(n => n < i).length : WHITE.indexOf(i);
  return { note, black, shortcut: PIANO_SHORTCUTS[i], x: 0.07 + (position - (black ? 0.31 : 0)) * WIDTH,
    y: 0.48, w: WIDTH * (black ? 0.62 : 1), h: black ? 0.26 : 0.43 };
});
const HIT_ORDER = [...PIANO_KEYS.filter(k => k.black), ...PIANO_KEYS.filter(k => !k.black)];
export function hitPianoKey(x, y) {
  return HIT_ORDER.find(k => x >= k.x && x < k.x + k.w && y >= k.y && y <= k.y + k.h) ?? null;
}
const valid = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);

export function createPiano(output, options = {}) {
  const config = { pressDepth: 0.018, releaseDepth: 0.005, debounceMs: 45, gapMs: 200, ...options };
  const allowedNotes = new Set([...NOTES, ...(options.extraNotes ?? [])]);
  const fingers = new Map(), sources = new Map(), activeNotes = new Set();
  let running = false;
  function release(source) {
    const note = sources.get(source);
    if (!note) return;
    sources.delete(source);
    if (![...sources.values()].includes(note)) { activeNotes.delete(note); output.noteOff(note); }
  }
  function press(source, note) {
    if (!running || !allowedNotes.has(note) || sources.get(source) === note) return;
    release(source); sources.set(source, note);
    if (!activeNotes.has(note)) { activeNotes.add(note); output.noteOn(note, 0.7); }
  }
  function stop() {
    for (const source of [...sources.keys()]) release(source);
    fingers.clear(); running = false;
  }
  return {
    activeNotes, press, release, stop,
    start() { stop(); running = true; },
    setSensitivity(value) { config.pressDepth = 0.032 - Math.max(0, Math.min(1, value)) * 0.026; },
    update(hands, now) {
      if (!running) return;
      const seen = new Set();
      for (const hand of hands) {
        for (const tipIndex of [4, 8, 12, 16, 20]) {
          const id = `hand:${hand.side}:${tipIndex}`;
          const tip = hand.points?.[tipIndex], joint = hand.points?.[tipIndex === 4 ? 3 : tipIndex - 2];
          if (!valid(tip) || !valid(joint)) continue;
          seen.add(id);
          const depth = tip.y - joint.y, key = hitPianoKey(tip.x, tip.y);
          let state = fingers.get(id);
          if (!state || now - state.time > config.gapMs) {
            release(id);
            state = { armed: depth <= config.releaseDepth, candidate: null, since: now };
            fingers.set(id, state);
          }
          state.time = now;
          if (!key || depth <= config.releaseDepth) {
            release(id); state.candidate = null; state.armed = depth <= config.releaseDepth; continue;
          }
          // A held finger cannot slide into another note without lifting first.
          if (sources.has(id)) { if (sources.get(id) !== key.note) release(id); continue; }
          if (!state.armed || depth < config.pressDepth) { state.candidate = null; continue; }
          if (state.candidate !== key.note) { state.candidate = key.note; state.since = now; }
          if (now - state.since >= config.debounceMs) { press(id, key.note); state.armed = false; }
        }
      }
      for (const id of fingers.keys()) {
        if (!seen.has(id)) { release(id); fingers.delete(id); }
      }
    },
  };
}

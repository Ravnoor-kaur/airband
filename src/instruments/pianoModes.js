import { createPiano } from './pianoController.js';
import { createFingerState, createFingerProfile, FINGERS, SIDES } from '../tracking/fingerState.js';
import { createFingerCalibration } from '../tracking/fingerCalibration.js';
import { createHandIdentity } from '../tracking/handIdentity.js';

export const EASY_PIANO_NOTES = {
  Left: { pinky: 'C4', ring: 'D4', middle: 'E4', index: 'F4', thumb: 'G4' },
  Right: { thumb: 'A4', index: 'B4', middle: 'C5', ring: 'D5', pinky: 'E5' },
};
export function createPianoModes(output, { profile = createFingerProfile(), ...options } = {}) {
  const piano = createPiano(output, { ...options, extraNotes: ['C5','D5','E5'] });
  const detector = createFingerState({ profile });
  const identity = createHandIdentity();
  const calibration = createFingerCalibration(profile);
  let mode = 'easy', running = false, waitForOpen = false;
  function resetTracking() { detector.reset(); identity.reset(); }
  function stop() { piano.stop(); resetTracking(); running = false; if (calibration.active) calibration.cancel(); }
  function start() { piano.start(); resetTracking(); running = true; waitForOpen = false; }
  function setMode(next) {
    if (!['easy','classic'].includes(next) || next === mode) return;
    const resume = running; stop(); mode = next; if (resume) start();
  }
  return {
    ...piano, start, stop, setMode,
    getMode: () => mode,
    getFingerStates: () => detector.state,
    calibration,
    startCalibration() { piano.stop(); piano.start(); resetTracking(); waitForOpen = false; calibration.start(); },
    resetCalibration() { piano.stop(); piano.start(); resetTracking(); waitForOpen = false; calibration.reset(); },
    cancelCalibration() { calibration.cancel(); resetTracking(); waitForOpen = false; },
    setSensitivity(value) { piano.setSensitivity(value); detector.setSensitivity(value); },
    update(hands, now) {
      if (!running) return;
      if (mode === 'classic') { piano.update(hands,now); return; }
      const stableHands = identity.update(hands,now);
      if (calibration.active) {
        detector.update(stableHands,now);
        if (calibration.update(stableHands,now)) { detector.reset(); waitForOpen = true; }
        return;
      }
      const states = detector.update(stableHands,now);
      if (waitForOpen) {
        if (SIDES.some(side => FINGERS.every(f => states[side][f].known && !states[side][f].pressed && states[side][f].candidate === null))) waitForOpen = false;
        return;
      }
      for (const side of SIDES) for (const finger of FINGERS) {
        const source = `easy:${side}:${finger}`;
        if (states[side][finger].pressed) piano.press(source, EASY_PIANO_NOTES[side][finger]);
        else piano.release(source);
      }
    },
  };
}

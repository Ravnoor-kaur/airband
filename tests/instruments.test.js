import test from 'node:test';
import assert from 'node:assert/strict';
import { createPiano, PIANO_KEYS, hitPianoKey } from '../src/instruments/pianoController.js';
import { createGuitar, CHORDS } from '../src/instruments/guitarController.js';
import { createGestureRouter } from '../src/tracking/gestureRouter.js';

function output() {
  const events = [];
  return { events, noteOn: n => events.push(['on', n]), noteOff: n => events.push(['off', n]) };
}
function hand(tips = [], side = 'Right', gesture = null) {
  const points = Array.from({ length: 21 }, () => ({ x: 0.1, y: 0.2, z: 0 }));
  for (const [i, x, y, bend = -0.03] of tips) {
    points[i] = { x, y, z: 0 };
    points[i === 4 ? 3 : i - 2] = { x, y: y - bend, z: 0 };
  }
  return { side, points, gesture };
}
const lifted = () => hand([[8, 0.12, 0.8], [12, 0.4, 0.8]]);
const pressed = () => hand([[8, 0.12, 0.8, 0.04], [12, 0.4, 0.8, 0.04]]);

test('piano maps all twelve chromatic keys, with black keys taking priority', () => {
  assert.deepEqual(PIANO_KEYS.map(k => k.note), ['C4','C#4','D4','D#4','E4','F4','F#4','G4','G#4','A4','A#4','B4']);
  for (const k of PIANO_KEYS) {
    assert.equal(hitPianoKey(k.x + k.w / 2, k.y + k.h * (k.black ? 0.5 : 0.9))?.note, k.note);
  }
  const sharp = PIANO_KEYS[1];
  assert.equal(hitPianoKey(sharp.x + sharp.w * 0.75, 0.85)?.note, 'D4');
  assert.equal(hitPianoKey(sharp.x + sharp.w * 0.25, 0.85)?.note, 'C4');
  assert.equal(hitPianoKey(0, 0), null);
});

test('piano debounces presses, supports polyphony, suppresses repeated frames and releases lifted fingers', () => {
  const out = output(), piano = createPiano(out);
  piano.start();
  piano.update([lifted()], 0);
  piano.update([pressed()], 20);
  assert.equal(out.events.length, 0);
  piano.update([pressed()], 80);
  piano.update([pressed()], 100);
  assert.deepEqual(out.events, [['on','C4'], ['on','E4']]);
  piano.update([lifted()], 120);
  assert.deepEqual(out.events.slice(2), [['off','C4'], ['off','E4']]);
});

test('piano disappearance, zone exit and switching release every held note', () => {
  const out = output(), piano = createPiano(out);
  piano.start(); piano.update([lifted()], 0); piano.update([pressed()], 20); piano.update([pressed()], 80);
  piano.update([], 100);
  assert.deepEqual(out.events.slice(-2), [['off','C4'], ['off','E4']]);
  piano.press('key:a','C4'); piano.press('key:s','D4'); piano.stop(); piano.stop();
  assert.deepEqual(out.events.slice(-2), [['off','C4'], ['off','D4']]);
  piano.start(); piano.update([lifted()], 200); piano.update([pressed()], 220); piano.update([pressed()], 280);
  piano.update([hand([[8, 0, 0.8, 0.04], [12, 0, 0.8, 0.04]])], 300);
  assert.equal(piano.activeNotes.size, 0);
});

test('piano shares a note across fingers and manual sources without early note-off', () => {
  const out = output(), piano = createPiano(out); piano.start();
  piano.press('key:a','C4'); piano.press('pointer:1','C4'); piano.release('key:a');
  assert.deepEqual(out.events, [['on','C4']]);
  piano.release('pointer:1'); assert.deepEqual(out.events[1], ['off','C4']);
});

test('piano never attacks a newly appearing bent finger, stale sample, or invalid landmark', () => {
  const out = output(), piano = createPiano(out); piano.start();
  piano.update([pressed()], 0); piano.update([pressed()], 80);
  piano.update([lifted()], 100); piano.update([pressed()], 500); piano.update([pressed()], 580);
  piano.update([{ side: 'Right', points: [] }], 600);
  assert.deepEqual(out.events, []);
});

test('guitar chord mapping and manual selection', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(CHORDS).map(([k,v]) => [k,v.notes])), {
    C: ['C4','E4','G4'], G: ['G3','B3','D4'], Am: ['A3','C4','E4'], F: ['F3','A3','C4'],
  });
  const out = output(), guitar = createGuitar(out); guitar.start();
  assert.equal(guitar.selectChord('nope'), false);
  guitar.selectChord('Am'); guitar.strum('down', 0);
  assert.deepEqual(out.events, [['on','A3'],['on','C4'],['on','E4']]);
});

test('guitar detects both directions, applies cooldown, and releases old notes on retrigger', () => {
  const out = output(), guitar = createGuitar(out); guitar.start();
  guitar.update([hand([[8, 0.7, 0.4]])], 0);
  guitar.update([hand([[8, 0.7, 0.7]])], 100);
  assert.equal(guitar.direction, 'down'); assert.equal(out.events.length, 3);
  guitar.update([hand([[8, 0.7, 0.4]])], 140);
  assert.equal(out.events.length, 3);
  guitar.update([hand([[8, 0.7, 0.7]])], 230);
  guitar.update([hand([[8, 0.7, 0.4]])], 310);
  assert.equal(guitar.direction, 'up'); assert.equal(out.events.length, 9);
  guitar.stop(); assert.equal(out.events.length, 12);
});

test('guitar ignores jitter, left hand, missing hands, stale frames and crossings outside zone', () => {
  const out = output(), guitar = createGuitar(out); guitar.start();
  for (let i = 0; i < 10; i++) guitar.update([hand([[8, 0.7, 0.55 + (i % 2 ? 0.01 : -0.01)]])], i * 30);
  guitar.update([hand([[8, 0.1, 0.4]])], 400); guitar.update([hand([[8, 0.1, 0.7]])], 450);
  guitar.update([hand([[8, 0.7, 0.4]], 'Left')], 500); guitar.update([hand([[8, 0.7, 0.7]], 'Left')], 550);
  guitar.update([hand([[8, 0.7, 0.4]])], 600); guitar.update([], 620); guitar.update([hand([[8, 0.7, 0.7]])], 650);
  guitar.update([hand([[8, 0.7, 0.4]])], 1000);
  assert.deepEqual(out.events, []);
});

test('guitar only accepts stable chord labels from left hand and auto-releases strums', () => {
  const out = output(), guitar = createGuitar(out, { getGesture: h => h.gesture }); guitar.start();
  for (let t = 0; t <= 250; t += 50) guitar.update([hand([], 'Left', 'chord_f')], t);
  assert.equal(guitar.chord, 'F');
  guitar.update([hand([], 'Left', 'peace')], 280); guitar.update([hand([], 'Right', 'chord_c')], 300);
  assert.equal(guitar.chord, 'F');
  guitar.strum('up', 400); guitar.update([], 1000);
  assert.equal(out.events.filter(e => e[0] === 'off').length, 3);
});

test('gesture switching is opt-in, stable, one-shot, and rejects ambiguous hands', () => {
  const router = createGestureRouter({ palm: 'piano', peace: 'theremin' });
  assert.equal(router.update(['palm'], 0), null);
  router.arm(true); assert.equal(router.update(['palm'], 0), null);
  assert.equal(router.update(['palm','peace'], 800), null);
  assert.equal(router.update(['palm'], 900), null);
  for (let t = 1000; t <= 1500; t += 100) assert.equal(router.update(['palm'], t), null);
  assert.equal(router.update(['palm'], 1600), 'piano');
  assert.equal(router.armed, false);
  assert.equal(router.update(['peace'], 2400), null);
});

// These sequences exercise time-based behavior at different camera frame rates.
test('piano hysteresis holds a note through small bend jitter but requires a lift to retrigger', () => {
  const out = output(), piano = createPiano(out); piano.start();
  piano.update([hand([[8, 0.12, 0.8]])], 0);
  piano.update([hand([[8, 0.12, 0.8, 0.04]])], 20);
  piano.update([hand([[8, 0.12, 0.8, 0.04]])], 80);
  for (let t = 100; t <= 300; t += 20) piano.update([hand([[8, 0.12, 0.8, 0.01]])], t);
  assert.deepEqual(out.events, [['on', 'C4']]);
  piano.update([hand([[8, 0.12, 0.8]])], 320);
  piano.update([hand([[8, 0.12, 0.8, 0.04]])], 340);
  piano.update([hand([[8, 0.12, 0.8, 0.04]])], 400);
  assert.deepEqual(out.events, [['on','C4'], ['off','C4'], ['on','C4']]);
});

test('guitar suppresses slow drift and stationary holds', () => {
  const out = output(), guitar = createGuitar(out); guitar.start();
  for (let i = 0; i < 40; i++) guitar.update([hand([[8, 0.7, 0.48 + i * 0.004]])], i * 100);
  assert.deepEqual(out.events, []);
  guitar.update([hand([[8, 0.7, 0.4]])], 4000);
  guitar.update([hand([[8, 0.7, 0.7]])], 4100);
  for (let t = 4200; t < 5000; t += 50) guitar.update([hand([[8, 0.7, 0.7]])], t);
  assert.equal(out.events.filter(e => e[0] === 'on').length, 3);
});

test('instrument stop disables future input and resets pending presses and crossings', () => {
  const out = output(), piano = createPiano(out), guitar = createGuitar(out);
  piano.start(); piano.update([lifted()], 0); piano.update([pressed()], 20); piano.stop();
  piano.update([pressed()], 100); piano.press('key:a', 'C4');
  guitar.start(); guitar.update([hand([[8, 0.7, 0.4]])], 0); guitar.stop();
  guitar.strum('down', 100); guitar.start(); guitar.update([hand([[8, 0.7, 0.7]])], 120);
  assert.deepEqual(out.events, []);
});

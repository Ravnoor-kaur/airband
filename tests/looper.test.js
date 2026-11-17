import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotePlayback } from '../src/audio/notePlayback.js';
import { createPiano } from '../src/instruments/pianoController.js';
import { createGuitar } from '../src/instruments/guitarController.js';
import { recordEvent, startRecording, stopRecording, getEvents, playRecording, stopPlayback, clearRecording, isPlaying } from '../src/audio/looper.js';

function fixture() {
  const calls = [];
  const playback = createNotePlayback({
    playNote: (n, v) => calls.push(['on', n, v]), releaseNote: n => calls.push(['off', n]), playSound: n => calls.push(['drum', n]),
  });
  return { calls, playback };
}
test('playback cleanup releases all voices, including incomplete recorded chords', () => {
  const { calls, playback } = fixture();
  for (const note of ['C4','E4','G4']) playback.handle({ type: 'noteOn', value: note, volume: 0.6 });
  playback.handle({ type: 'noteOff', value: 'E4' });
  playback.releaseAll(); playback.releaseAll();
  assert.deepEqual(calls.filter(c => c[0] === 'off'), [['off','E4'], ['off','C4'], ['off','G4']]);
  playback.handle({ type: 'drum', value: 'snare' });
  assert.deepEqual(calls.at(-1), ['drum','snare']);
});
test('piano and guitar takes replay through the existing looper event contract', async () => {
  clearRecording(); startRecording();
  const output = { noteOn: (n, v) => recordEvent('noteOn', n, v), noteOff: n => recordEvent('noteOff', n) };
  const piano = createPiano(output), guitar = createGuitar(output);
  piano.start(); piano.press('a', 'C4'); piano.press('d', 'E4'); piano.stop();
  guitar.start(); guitar.selectChord('F'); guitar.strum('down', 0); guitar.stop(); stopRecording();
  const events = getEvents();
  assert.equal(events.filter(e => e.type === 'noteOn').length, 5);
  assert.equal(events.filter(e => e.type === 'noteOff').length, 5);
  const { calls, playback } = fixture();
  await new Promise(resolve => playRecording(playback.handle, resolve));
  playback.releaseAll();
  assert.equal(isPlaying(), false);
  assert.equal(calls.filter(e => e[0] === 'on').length, 5);
  assert.equal(calls.filter(e => e[0] === 'off').length, 5);
  clearRecording();
});
test('stopping playback cancels scheduled attacks', async () => {
  clearRecording(); startRecording(); recordEvent('noteOn', 'C4', 0.7); stopRecording();
  const { calls, playback } = fixture();
  playRecording(playback.handle); stopPlayback(); playback.releaseAll();
  await new Promise(resolve => setTimeout(resolve, 65));
  assert.deepEqual(calls, []); assert.equal(isPlaying(), false); clearRecording();
});

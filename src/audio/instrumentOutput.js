// Same synth and recording contract as theremin; no additional AudioContext.
import { playNote, releaseNote } from './audioEngine.js';
import { recordEvent } from './looper.js';
export const instrumentOutput = {
  noteOn(note, volume) { playNote(note, volume); recordEvent('noteOn', note, volume); },
  noteOff(note) { releaseNote(note); recordEvent('noteOff', note); },
};

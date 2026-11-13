
// src/instruments/theremin.js

import { playNote, releaseNote } from "../audio/audioEngine.js";
import { recordEvent } from "../audio/looper.js";

let currentNote = null;

const notes = [
  "C4",
  "D4",
  "E4",
  "F4",
  "G4",
  "A4",
  "B4",
  "C5"
];

function getNote(hand) {
  if (!hand || !hand.points || hand.points.length === 0) {
    return null;
  }

  const x = hand.points[8]?.x ?? hand.points[0].x;

  const index = Math.min(
    notes.length - 1,
    Math.max(0, Math.floor(x * notes.length))
  );

  return notes[index];
}

const theremin = {
  start() {
    currentNote = null;
  },

  stop() {
    if (currentNote) {
      releaseNote(currentNote);

      // Record note release
      recordEvent("noteOff", currentNote);

      currentNote = null;
    }
  },

  update(hands) {
    // Release note when no hands are detected
    if (!hands.length) {
      if (currentNote) {
        releaseNote(currentNote);

        // Record note release
        recordEvent("noteOff", currentNote);

        currentNote = null;
      }

      return;
    }

    const note = getNote(hands[0]);

    if (!note) return;

    // Change note when hand moves to another position
    if (note !== currentNote) {
      if (currentNote) {
        releaseNote(currentNote);

        // Record previous note release
        recordEvent("noteOff", currentNote);
      }

      currentNote = note;

      // Play new note
      playNote(note);

      // Record new note starting
      recordEvent("noteOn", note, 0.8);
    }
  },

  draw(ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "24px sans-serif";

    if (currentNote) {
      ctx.fillText(
        `Theremin Note: ${currentNote}`,
        20,
        40
      );
    }
  }
};

export default theremin;

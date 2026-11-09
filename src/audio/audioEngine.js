// Audio engine. Built by Moutushi.
import * as Tone from "tone";

export async function unlockAudio() {
  await Tone.start(); // must run inside a click
}

export function playSound(name, volume = 1) {
  // TODO: play a preloaded sample from /sounds
  console.debug("playSound", name, volume);
}

export function playNote(note, volume = 1) {
  // TODO: start a note on the synth
  console.debug("playNote", note, volume);
}

export function releaseNote(note) {
  // TODO: stop a held note
  console.debug("releaseNote", note);
}

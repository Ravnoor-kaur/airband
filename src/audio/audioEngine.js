// Audio engine. Built by Moutushi.
// TEMPORARY: simple synth drums so the drums can be tested before real samples exist.
// Moutushi replaces playSound with preloaded samples from /sounds.
import * as Tone from "tone";

let kit = null;

export async function unlockAudio() {
    await Tone.start(); // must run inside a click
    Tone.getContext().lookAhead = 0; // play sounds immediately, no scheduling delay
    kit = {
        kick: new Tone.MembraneSynth().toDestination(),
        snare: new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.15, sustain: 0 } }).toDestination(),
        hihat: new Tone.MetalSynth({ envelope: { decay: 0.05 }, volume: -18 }).toDestination(),
        cymbal: new Tone.MetalSynth({ envelope: { decay: 0.8 }, volume: -20 }).toDestination(),
    };
}

export function playSound(name, volume = 1) {
    const t = Tone.now();
    if (name === "kick") kit?.kick.triggerAttackRelease("C1", "8n", t, volume);
    else if (name === "snare") kit?.snare.triggerAttackRelease("16n", t, volume);
    else if (name === "hihat") kit?.hihat.triggerAttackRelease(400, "32n", t, volume);
    else if (name === "cymbal") kit?.cymbal.triggerAttackRelease(250, "2n", t, volume);
}

export function playNote(note, volume = 1) {
    // TODO: start a note on the synth
    console.debug("playNote", note, volume);
}

export function releaseNote(note) {
    // TODO: stop a held note
    console.debug("releaseNote", note);
}
<<<<<<< HEAD

import * as Tone from "tone";

const samples = {};

let audioReady = false;
let loadingPromise = null;

// Initialize browser audio and load sound samples
export async function startAudio() {

    // Avoid loading samples multiple times
    if (audioReady) return true;

    // Avoid duplicate initialization requests
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
        try {
            await Tone.start();

            samples.snare = new Tone.Player({
                url: "/sounds/snare.wav"
            }).toDestination();

            samples.kick = new Tone.Player({
                url: "/sounds/kick.wav"
            }).toDestination();

            samples.hihat = new Tone.Player({
                url: "/sounds/hihat.wav"
            }).toDestination();

            samples.cymbal = new Tone.Player({
                url: "/sounds/cymbal.wav"
            }).toDestination();

            await Tone.loaded();

            audioReady = true;

            console.log("AirBand audio ready!");

            return true;

        } catch (error) {
            console.error("Audio initialization failed:", error);
            return false;
        }
    })();

    const result = await loadingPromise;

    loadingPromise = null;

    return result;
=======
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
>>>>>>> 79604d93f4ae7f19bf6578224d9bb8b8d7b4ca16
}

// Play drum sound
export function playSound(name, volume = 1) {
<<<<<<< HEAD

    if (!audioReady) {
        console.warn("Audio is not initialized.");
        return;
    }

    const player = samples[name];

    if (!player) {
        console.warn(`Sound not found: ${name}`);
        return;
    }

    // Restrict volume between 0 and 1
    const safeVolume = Math.max(
        0.01,
        Math.min(1, volume)
    );

    player.volume.value = Tone.gainToDb(safeVolume);

    player.start();
}

// Create synthesizer
const synth = new Tone.PolySynth().toDestination();

// Play musical note
export function playNote(note, volume = 0.8) {

    if (!audioReady) return;

    const safeVolume = Math.max(
        0,
        Math.min(1, volume)
    );

    synth.triggerAttack(note, undefined, safeVolume);
=======
    const t = Tone.now();
    if (name === "kick") kit?.kick.triggerAttackRelease("C1", "8n", t, volume);
    else if (name === "snare") kit?.snare.triggerAttackRelease("16n", t, volume);
    else if (name === "hihat") kit?.hihat.triggerAttackRelease(400, "32n", t, volume);
    else if (name === "cymbal") kit?.cymbal.triggerAttackRelease(250, "2n", t, volume);
}

export function playNote(note, volume = 1) {
    // TODO: start a note on the synth
    console.debug("playNote", note, volume);
>>>>>>> 79604d93f4ae7f19bf6578224d9bb8b8d7b4ca16
}

// Release musical note
export function releaseNote(note) {
<<<<<<< HEAD

    if (!audioReady) return;

    synth.triggerRelease(note);
}
=======
    // TODO: stop a held note
    console.debug("releaseNote", note);
}
>>>>>>> 79604d93f4ae7f19bf6578224d9bb8b8d7b4ca16

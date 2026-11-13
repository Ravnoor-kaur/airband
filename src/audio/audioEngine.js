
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
}

// Play drum sound
export function playSound(name, volume = 1) {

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
}

// Release musical note
export function releaseNote(note) {

    if (!audioReady) return;

    synth.triggerRelease(note);
}

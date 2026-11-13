
import * as Tone from "tone";

const samples = {};

let audioReady = false;
let loadingPromise = null;

// PolySynth for piano, guitar and other musical notes
const synth = new Tone.PolySynth(Tone.Synth).toDestination();

/**
 * Initializes browser audio and loads sound samples.
 */
export async function startAudio() {

    // Avoid loading samples multiple times
    if (audioReady) return true;

    // Avoid duplicate initialization requests
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
        try {
            // Unlock browser audio
            await Tone.start();

            // Reduce scheduling delay
            Tone.getContext().lookAhead = 0;

            // Load drum samples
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

            // Wait until samples are loaded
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

/**
 * Plays a drum sound using the loaded samples.
 */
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
        0.0001,
        Math.min(1, volume)
    );

    player.volume.value = Tone.gainToDb(safeVolume);

    player.start(Tone.now());
}

/**
 * Plays a musical note.
 */
export function playNote(note, volume = 0.8) {

    if (!audioReady) return;

    const safeVolume = Math.max(
        0,
        Math.min(1, volume)
    );

    synth.triggerAttack(note, Tone.now(), safeVolume);
}

/**
 * Releases a previously played musical note.
 */
export function releaseNote(note) {

    if (!audioReady) return;

    synth.triggerRelease(note, Tone.now());
}

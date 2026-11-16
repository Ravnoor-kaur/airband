import * as Tone from "tone";

let audioReady = false;
let loadingPromise = null;
let kit = null;
let synth = null;

/**
 * Initializes browser audio and creates the instruments.
 */
export async function startAudio() {
    if (audioReady) return true;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
        try {
            // Unlock browser audio (must run inside a click)
            await Tone.start();

            // Play sounds immediately, no scheduling delay
            Tone.getContext().lookAhead = 0;

            // Synth drums: no sound files to load, short hits only
            kit = {
                kick: new Tone.MembraneSynth().toDestination(),
                snare: new Tone.NoiseSynth({
                    envelope: { attack: 0.001, decay: 0.15, sustain: 0 },
                }).toDestination(),
                hihat: new Tone.MetalSynth({
                    envelope: { decay: 0.05 },
                    volume: -18,
                }).toDestination(),
                cymbal: new Tone.MetalSynth({
                    envelope: { decay: 0.8 },
                    volume: -20,
                }).toDestination(),
            };

            // PolySynth for piano, guitar and other musical notes
            synth = new Tone.PolySynth(Tone.Synth).toDestination();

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
 * Plays a drum sound.
 */
export function playSound(name, volume = 1) {
    if (!audioReady) return;

    const v = Math.max(0.05, Math.min(1, volume));
    const t = Tone.now();

    if (name === "kick") kit.kick.triggerAttackRelease("C1", "8n", t, v);
    else if (name === "snare") kit.snare.triggerAttackRelease("16n", t, v);
    else if (name === "hihat") kit.hihat.triggerAttackRelease(400, "32n", t, v);
    else if (name === "cymbal") kit.cymbal.triggerAttackRelease(250, "2n", t, v);
    else console.warn(`Sound not found: ${name}`);
}

/**
 * Plays a musical note.
 */
export function playNote(note, volume = 0.8) {
    if (!audioReady) return;
    synth.triggerAttack(note, Tone.now(), Math.max(0, Math.min(1, volume)));
}

/**
 * Releases a previously played musical note.
 */
export function releaseNote(note) {
    if (!audioReady) return;
    synth.triggerRelease(note, Tone.now());
}

import * as Tone from "tone";

let beatCount = 0;
let scheduleId = null;
let running = false;

let tempo = 120;
const beatsPerBar = 4;

// Create the sound used for each metronome beat
const clickSynth = new Tone.MembraneSynth().toDestination();

// Change the tempo
export function setTempo(bpm) {
    if (bpm < 40 || bpm > 240) {
        console.warn("Tempo must be between 40 and 240 BPM.");
        return;
    }

    tempo = bpm;
    Tone.Transport.bpm.value = tempo;
}

// Get the current tempo
export function getTempo() {
    return tempo;
}

// Start the metronome
export async function startMetronome(onBeat) {

    if (running) return;

    await Tone.start();

    beatCount = 0;
    Tone.Transport.stop();
    Tone.Transport.position = 0;
    Tone.Transport.bpm.value = tempo;

    // Schedule one click for every beat
    scheduleId = Tone.Transport.scheduleRepeat((time) => {

        beatCount++;

        const beat = ((beatCount - 1) % beatsPerBar) + 1;
        const bar = Math.floor((beatCount - 1) / beatsPerBar) + 1;

        // Make the first beat of each bar stronger
        const volume = beat === 1 ? 0.9 : 0.5;

        clickSynth.triggerAttackRelease(
            beat === 1 ? "C5" : "C4",
            "16n",
            time,
            volume
        );

        // Notify the application about the beat
        if (onBeat) {
            onBeat({
                beat,
                bar,
                time
            });
        }

    }, "4n");

    running = true;
    Tone.Transport.start();
}

// Stop the metronome
export function stopMetronome() {

    if (!running) return;

    if (scheduleId !== null) {
        Tone.Transport.clear(scheduleId);
        scheduleId = null;
    }

    Tone.Transport.stop();
    Tone.Transport.position = 0;

    running = false;
    beatCount = 0;
}

// Check whether metronome is running
export function isMetronomeRunning() {
    return running;
}

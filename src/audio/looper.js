// src/audio/looper.js

const MAX_LOOPS = 4;

const loops = [];
let currentRecording = [];

let recording = false;
let recordStart = 0;

let playing = false;
let playbackTimers = [];

// Start recording a new loop
export function startRecording() {
  if (loops.length >= MAX_LOOPS) {
    console.warn("Maximum loop count reached");
    return false;
  }

  currentRecording = [];
  recording = true;
  recordStart = performance.now();

  return true;
}

// Stop recording and save loop
export function stopRecording() {
  if (!recording) return;

  recording = false;

  if (currentRecording.length > 0) {
    loops.push([...currentRecording]);
  }
}

// Recording status
export function isRecording() {
  return recording;
}

// Playback status
export function isPlaying() {
  return playing;
}

// Number of stored loops
export function getLoopCount() {
  return loops.length;
}

// Remove all loops
export function clearLoops() {
  stopPlayback();

  recording = false;
  currentRecording = [];
  loops.length = 0;
}

// Record an event
export function recordEvent(type, value, volume) {
  if (!recording) return;

  const event = {
    type,
    value,
    time: performance.now() - recordStart
  };

  if (volume !== undefined) {
    event.volume = volume;
  }

  currentRecording.push(event);
}

// All saved loops
export function getLoops() {
  return loops;
}

// Stop playback
export function stopPlayback() {
  playbackTimers.forEach(timer => clearTimeout(timer));

  playbackTimers = [];
  playing = false;
}

// Play all loops together (layering)
export function playRecording(callback, onComplete) {
  if (loops.length === 0 || playing) return;

  playing = true;

  let longestTime = 0;

  for (const loop of loops) {
    for (const event of loop) {
      const timer = setTimeout(() => {
        if (playing) {
          callback(event);
        }
      }, event.time);

      playbackTimers.push(timer);

      if (event.time > longestTime) {
        longestTime = event.time;
      }
    }
  }

  const finishTimer = setTimeout(() => {
    playing = false;
    playbackTimers = [];

    if (onComplete) {
      onComplete();
    }
  }, longestTime + 100);

  playbackTimers.push(finishTimer);
}
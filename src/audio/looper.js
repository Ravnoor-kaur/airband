
const events = [];

let recording = false;
let recordStart = 0;

let playing = false;
let playbackTimers = [];

// Start a fresh recording
export function startRecording() {
  stopPlayback();

  events.length = 0;
  recording = true;
  recordStart = performance.now();
}

// Stop recording
export function stopRecording() {
  recording = false;
}

// Check recording status
export function isRecording() {
  return recording;
}

// Check playback status
export function isPlaying() {
  return playing;
}

// Clear recorded events
export function clearRecording() {
  stopPlayback();
  recording = false;
  events.length = 0;
}

// Record an event with optional volume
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

  events.push(event);
}

// Get recorded events
export function getEvents() {
  return [...events];
}

// Stop playback and clear pending timers
export function stopPlayback() {
  playbackTimers.forEach(timer => clearTimeout(timer));

  playbackTimers = [];
  playing = false;
}

// Play recorded events
export function playRecording(callback, onComplete) {
  if (events.length === 0 || playing) return;

  stopRecording();
  playing = true;

  const lastEventTime = Math.max(
    ...events.map(event => event.time)
  );

  for (const event of events) {
    const timer = setTimeout(() => {
      if (playing) {
        callback(event);
      }
    }, event.time);

    playbackTimers.push(timer);
  }

  // Finish after the last recorded event
  const finishTimer = setTimeout(() => {
    playbackTimers = [];
    playing = false;

    if (onComplete) {
      onComplete();
    }
  }, lastEventTime + 50);

  playbackTimers.push(finishTimer);
}

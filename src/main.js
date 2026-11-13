// Main loop: tracking -> gestures -> active instrument -> drawing.
// Owner: project setup / integration.

import {
  startRecording,
  stopRecording,
  playRecording,
  stopPlayback,
  clearRecording,
  isRecording,
  isPlaying,
  getEvents
} from "./audio/looper.js";

import {
  startAudio,
  playSound,
  playNote,
  releaseNote
} from "./audio/audioEngine.js";

import "./style.css";
import { HandLandmarker } from "@mediapipe/tasks-vision";
import { startHandTracker, getHands } from "./tracking/handTracker.js";
import { smoothHands } from "./tracking/motion.js";
import { loadGestureModel, getGesture, GESTURE_TO_INSTRUMENT } from "./ml/gestureModel.js";
import { startAudio } from "./audio/audioEngine.js";
import { drawEffects } from "./ui/effects.js";
import { updateDisplay } from "./ui/display.js";
import drums from "./instruments/drums.js";
import piano from "./instruments/piano.js";
import guitar from "./instruments/guitar.js";

import theremin from "./instruments/theremin.js";

const instruments = { drums, piano, guitar, theremin };
const ORDER = ["drums", "piano", "guitar", "theremin"];
const HAND_COLORS = ["#ffb84d", "#5ee0c8"];

const canvas = document.querySelector("#stage");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const startBtn = document.querySelector("#start");
const statusEl = document.querySelector("#status");
// Looper controls
const recordBtn = document.querySelector("#record");
const playBtn = document.querySelector("#play");
const stopBtn = document.querySelector("#stop");
const clearBtn = document.querySelector("#clear");
const looperStatus = document.querySelector("#looper-status");

let appReady = false;

let video = null;
let active = instruments.drums;
let fps = 0, lastFrame = performance.now();

export function switchInstrument(name) {
  const next = instruments[name];
  if (!next || next === active) return;
  active.stop();
  active = next;
  active.start();
  updateDisplay({ instrument: name });
}

// Manual switching (keys 1–4 and the buttons) until the gesture model is ready.
document.querySelectorAll("#instruments button").forEach((btn) =>
  btn.addEventListener("click", () => switchInstrument(btn.dataset.instrument))
);
window.addEventListener("keydown", (e) => {
  const name = ORDER[Number(e.key) - 1];
  if (name) switchInstrument(name);
});
updateDisplay({ instrument: "drums" });

startBtn.addEventListener("click", async () => {
  startBtn.disabled = true;
  statusEl.textContent = "Starting camera and loading hand tracking…";
  try {
    const audioStarted = await startAudio();

if (!audioStarted) {
    throw new Error("Audio initialization failed. Please try again.");
} // browsers only allow sound after a click

    video = await startHandTracker(document.querySelector("#camera"));
    await loadGestureModel();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    overlay.hidden = true;
    
    active.start();

appReady = true;

// Enable looper buttons
recordBtn.disabled = false;
playBtn.disabled = false;
stopBtn.disabled = false;
clearBtn.disabled = false;

looperStatus.textContent = "Ready to record!";

requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    statusEl.textContent = explain(err);
    startBtn.disabled = false;
  }
});

function loop(now) {
  const hands = smoothHands(getHands(now));

  for (const hand of hands) {
    const target = GESTURE_TO_INSTRUMENT[getGesture(hand)];
    if (target) switchInstrument(target);
  }

  active.update(hands, now);
  draw(hands, now);

  fps = 0.9 * fps + 0.1 * (1000 / Math.max(1, now - lastFrame));
  lastFrame = now;
  updateDisplay({ hands: hands.length, fps });

  requestAnimationFrame(loop);
}

function draw(hands, now) {
  const { width: w, height: h } = canvas;

  // Mirrored video so moving right moves right on screen.
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();
  ctx.fillStyle = "rgba(29, 22, 48, 0.45)"; // dim the video so overlays stand out
  ctx.fillRect(0, 0, w, h);

  active.draw(ctx);
  hands.forEach((hand, i) => drawHand(hand, HAND_COLORS[i % 2]));
  drawEffects(ctx, now);
}

function drawHand(hand, color) {
  const { width: w, height: h } = canvas;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
    const a = hand.points[start], b = hand.points[end];
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  for (const p of hand.points) {
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function explain(err) {
  if (err?.name === "NotAllowedError")
    return "Camera access was blocked. Click the camera icon in the address bar, allow it, then press Start again.";
  if (err?.name === "NotFoundError")
    return "No webcam found. Plug one in or check that no other app is using it, then press Start again.";
  return "Hand tracking didn't load. Run “npm run setup” in the terminal, restart “npm run dev”, then press Start again.";
}

// Track currently playing theremin note
let playbackNote = null;

// Handle recorded events during playback
function handlePlaybackEvent(event) {

  if (event.type === "drum") {
    playSound(event.value, event.volume ?? 1);
  }

  else if (event.type === "noteOn") {
    playbackNote = event.value;
    playNote(event.value, event.volume ?? 0.8);
  }

  else if (event.type === "noteOff") {
    releaseNote(event.value);

    if (playbackNote === event.value) {
      playbackNote = null;
    }
  }
}

recordBtn.addEventListener("click", () => {
  if (!appReady) return;

  if (isRecording()) {
    stopRecording();
    recordBtn.textContent = "Record";
    looperStatus.textContent = "Recording stopped.";
    return;
  }

  if (playbackNote) {
    releaseNote(playbackNote);
    playbackNote = null;
  }

  startRecording();

  recordBtn.textContent = "Recording...";
  looperStatus.textContent = "Recording your performance...";
});

playBtn.addEventListener("click", () => {
  if (!appReady) return;

  if (isRecording()) {
    stopRecording();
  }

  const recordedEvents = getEvents();

  if (recordedEvents.length === 0) {
    looperStatus.textContent = "No recorded events. Please record first.";
    recordBtn.textContent = "Record";
    return;
  }

  recordBtn.textContent = "Record";

  looperStatus.textContent =
    `Playing ${recordedEvents.length} recorded events...`;

  playRecording(
    handlePlaybackEvent,
    () => {
      if (playbackNote) {
        releaseNote(playbackNote);
        playbackNote = null;
      }

      looperStatus.textContent = "Playback completed!";
    }
  );
});

stopBtn.addEventListener("click", () => {
  stopRecording();
  stopPlayback();

  if (playbackNote) {
    releaseNote(playbackNote);
    playbackNote = null;
  }

  recordBtn.textContent = "Record";
  looperStatus.textContent = "Recording and playback stopped.";
});

clearBtn.addEventListener("click", () => {
  stopRecording();
  stopPlayback();

  if (playbackNote) {
    releaseNote(playbackNote);
    playbackNote = null;
  }

  clearRecording();

  recordBtn.textContent = "Record";
  looperStatus.textContent = "Recording cleared.";
});


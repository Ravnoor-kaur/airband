// Main loop: tracking -> gestures -> active instrument -> drawing.
// Owner: project setup / integration.
import "./style.css";
import { HandLandmarker } from "@mediapipe/tasks-vision";
import { startHandTracker, getHands } from "./tracking/handTracker.js";
import { smoothHands } from "./tracking/motion.js";
import { loadGestureModel, getGesture, GESTURE_TO_INSTRUMENT } from "./ml/gestureModel.js";
import { unlockAudio } from "./audio/audioEngine.js";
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
    await unlockAudio(); // browsers only allow sound after a click
    video = await startHandTracker(document.querySelector("#camera"));
    await loadGestureModel();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    overlay.hidden = true;
    active.start();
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

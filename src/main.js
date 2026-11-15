// Main loop: tracking -> deliberate gesture routing -> instrument -> drawing.
import { startRecording, stopRecording, playRecording, stopPlayback, clearRecording,
  isRecording, isPlaying, getEvents } from './audio/looper.js';
import { startAudio, playSound, playNote, releaseNote } from './audio/audioEngine.js';
import { createNotePlayback } from './audio/notePlayback.js';
import './style.css';
import { HandLandmarker } from '@mediapipe/tasks-vision';
import { startHandTracker, stopHandTracker, getHands } from './tracking/handTracker.js';
import { smoothHands } from './tracking/motion.js';
import { loadGestureModel, getGesture, GESTURE_TO_INSTRUMENT } from './ml/gestureModel.js';
import { createGestureRouter } from './tracking/gestureRouter.js';
import { drawEffects } from './ui/effects.js';
import { updateDisplay } from './ui/display.js';
import { setupInstrumentControls } from './ui/instrumentControls.js';
import drums from './instruments/drums.js';
import piano from './instruments/piano.js';
import guitar from './instruments/guitar.js';
import theremin from './instruments/theremin.js';

const instruments = { drums, piano, guitar, theremin };
const canvas = document.querySelector('#stage'), ctx = canvas.getContext('2d');
const overlay = document.querySelector('#overlay'), statusEl = document.querySelector('#status');
const startBtn = document.querySelector('#start'), demoBtn = document.querySelector('#demo');
const cameraBtn = document.querySelector('#enable-camera'), gestureBtn = document.querySelector('#gesture-switch');
const recordBtn = document.querySelector('#record'), playBtn = document.querySelector('#play');
const stopBtn = document.querySelector('#stop'), clearBtn = document.querySelector('#clear');
const looperStatus = document.querySelector('#looper-status');
const router = createGestureRouter(GESTURE_TO_INSTRUMENT);
const playback = createNotePlayback({ playNote, releaseNote, playSound });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let appReady = false, video = null, startingCamera = false;
let active = drums, activeName = 'drums', fps = 0, lastFrame = performance.now(), lastReadout = 0;
const controls = setupInstrumentControls({ canvas, piano, guitar, current: () => activeName,
  canPlay: () => appReady && !isPlaying() && !router.armed, switchInstrument, panic });

function stopTransport() { stopPlayback(); playback.releaseAll(); }
function resetLive() { active.stop(); controls.reset(); if (appReady) active.start(); }
function disarm() {
  if (router.armed) statusEl.textContent = 'Playing mode. Use buttons or keys 1–4 to switch instruments.';
  router.arm(false);
  gestureBtn.setAttribute('aria-pressed', 'false');
}
function panic() {
  active.stop(); // Record releases before ending the take.
  stopRecording(); stopTransport(); controls.reset(); disarm();
  if (appReady) active.start();
  recordBtn.textContent = 'Record'; looperStatus.textContent = 'All notes stopped.';
}
export function switchInstrument(name) {
  const next = instruments[name];
  disarm();
  if (!next || next === active) return;
  stopTransport(); active.stop(); controls.reset();
  active = next; activeName = name;
  if (appReady) active.start();
  updateDisplay({ instrument: name }); controls.refresh();
}
for (const btn of document.querySelectorAll('#instruments button')) btn.addEventListener('click', () => switchInstrument(btn.dataset.instrument));
gestureBtn.addEventListener('click', () => {
  const armed = !router.armed;
  resetLive(); stopTransport(); router.arm(armed);
  gestureBtn.setAttribute('aria-pressed', String(armed));
  statusEl.textContent = armed ? 'Hold one switching pose steadily. Chord playing is paused. The classifier must be supplied by the team.' : 'Playing mode. Use buttons or keys 1–4 to switch instruments.';
});

async function enableAudio() {
  if (!await startAudio()) throw new Error('audio');
  if (appReady) return;
  appReady = true; overlay.hidden = true; active.start();
  for (const button of [recordBtn, playBtn, stopBtn, clearBtn, gestureBtn]) button.disabled = false;
  looperStatus.textContent = 'Ready to record. Playback pauses live input.';
  statusEl.textContent = 'Sound ready. Play with your keyboard or the on-screen controls.';
  controls.refresh();
}
demoBtn.addEventListener('click', async () => {
  demoBtn.disabled = true;
  try { await enableAudio(); if (activeName === 'drums') switchInstrument('piano'); }
  catch { statusEl.textContent = 'Sound could not start. Check your audio output and try again.'; }
  finally { demoBtn.disabled = false; }
});
async function enableCamera() {
  if (startingCamera || video) return;
  startingCamera = true; startBtn.disabled = true; cameraBtn.disabled = true;
  statusEl.textContent = 'Starting sound and camera…';
  try {
    await enableAudio();
    statusEl.textContent = 'Loading hand tracking. Keyboard controls are ready.';
    video = await startHandTracker(document.querySelector('#camera'));
    canvas.width = video.videoWidth || 1280; canvas.height = video.videoHeight || 720;
    try { await loadGestureModel(); }
    catch { statusEl.textContent = 'Hand tracking ready; gesture classifier unavailable. Use manual chord and instrument controls.'; return; }
    cameraBtn.textContent = 'Camera on';
    statusEl.textContent = 'Hand tracking ready. Use Z/X/C/V for chords; the gesture classifier is not trained yet.';
  } catch (err) {
    stopHandTracker(); video = null;
    statusEl.textContent = err.message === 'audio' ? 'Sound could not start. Try Play without camera again.' :
      err.name === 'NotAllowedError' ? 'Camera permission was blocked. Allow it in your browser and retry, or play with the keyboard.' :
      err.name === 'NotFoundError' ? 'No webcam found. Connect one and retry, or play with the keyboard.' :
      'Hand tracking could not start. Run npm run setup and retry. Keyboard controls are available after sound starts.';
  } finally { startingCamera = false; startBtn.disabled = false; cameraBtn.disabled = Boolean(video); }
}
startBtn.addEventListener('click', enableCamera); cameraBtn.addEventListener('click', enableCamera);

function loop(now) {
  let hands = [];
  try {
    if (video && !document.hidden && document.hasFocus()) hands = smoothHands(getHands(now));
    if (appReady && !document.hidden && document.hasFocus()) {
      if (router.armed) {
        const target = router.update(hands.map(getGesture), now);
        if (target) { switchInstrument(target); statusEl.textContent = `Switched to ${target}. Playing mode restored.`; }
      } else if (!isPlaying()) active.update(hands, now);
    }
  } catch (err) {
    // Stop a broken camera path once; never flood the animation loop with errors.
    panic(); stopHandTracker(); video = null;
    cameraBtn.disabled = false; cameraBtn.textContent = 'Enable camera';
    statusEl.textContent = 'Tracking stopped. Keyboard controls still work; retry the camera.';
    console.error('Tracking or instrument update failed:', err);
  }
  draw(hands, now);
  fps = 0.9 * fps + 0.1 * (1000 / Math.max(1, now - lastFrame)); lastFrame = now;
  if (now - lastReadout >= 100) {
    updateDisplay({ hands: hands.length, fps, recording: isRecording(), camera: Boolean(video) });
    controls.refresh(); lastReadout = now;
  }
  requestAnimationFrame(loop);
}
function draw(hands, now) {
  const { width: w, height: h } = canvas;
  ctx.fillStyle = '#1d1630'; ctx.fillRect(0, 0, w, h);
  if (video?.readyState >= 2) {
    ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0, w, h); ctx.restore();
    ctx.fillStyle = 'rgba(29,22,48,0.6)'; ctx.fillRect(0, 0, w, h);
  }
  ctx.save(); active.draw(ctx); ctx.restore();
  hands.forEach((hand, i) => drawHand(hand, ['#ffb84d', '#5ee0c8'][i % 2]));
  drawEffects(ctx, now, reducedMotion.matches);
}
function drawHand(hand, color) {
  const { width: w, height: h } = canvas;
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 3;
  for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
    const a = hand.points?.[start], b = hand.points?.[end];
    if (!a || !b) continue;
    ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
  }
  ctx.fillStyle = color;
  for (const p of hand.points ?? []) { if (!p) continue; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
recordBtn.addEventListener('click', () => {
  if (!appReady) return;
  if (isRecording()) {
    resetLive(); stopRecording(); recordBtn.textContent = 'Record'; looperStatus.textContent = 'Take saved. Press Play to listen.';
  } else {
    stopTransport(); resetLive(); disarm(); startRecording();
    recordBtn.textContent = 'Finish recording'; looperStatus.textContent = 'Recording your performance…';
  }
});
playBtn.addEventListener('click', () => {
  if (!appReady || isPlaying()) return;
  resetLive(); stopRecording(); disarm(); recordBtn.textContent = 'Record';
  if (!getEvents().length) { looperStatus.textContent = 'Record a performance first.'; return; }
  looperStatus.textContent = 'Playing your take. Live input is paused.';
  playRecording(playback.handle, () => { playback.releaseAll(); resetLive(); looperStatus.textContent = 'Playback completed.'; });
});
stopBtn.addEventListener('click', panic);
clearBtn.addEventListener('click', () => { panic(); clearRecording(); looperStatus.textContent = 'Recording cleared.'; });
window.addEventListener('blur', panic);
document.addEventListener('visibilitychange', () => { if (document.hidden) panic(); });
window.addEventListener('pagehide', () => { panic(); stopHandTracker(); });
updateDisplay({ instrument: activeName }); controls.refresh(); requestAnimationFrame(loop);

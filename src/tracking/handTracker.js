// Webcam + MediaPipe hand tracking. Returns up to 2 hands per frame.
// Each hand: { side: "Left" | "Right", score, points: [{x, y, z} x 21] }
// x and y go from 0 to 1 and are already mirrored to match the screen.
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { normalizeHands } from './handIdentity.js';

let landmarker = null;
let video = null;
let lastVideoTime = -1;
let lastHands = [];
let lastDetection = -Infinity;
let generation = 0;

export function stopHandTracker() {
  generation++;
  video?.srcObject?.getTracks().forEach(track => track.stop());
  if (video) video.srcObject = null;
  landmarker?.close();
  landmarker = null; video = null; lastHands = []; lastVideoTime = -1; lastDetection = -Infinity;
}

export async function startHandTracker(videoEl) {
  stopHandTracker();
  video = videoEl;
  const request = generation;
  let pendingLandmarker = null;
  function checkCurrent() {
    if (request !== generation) throw new DOMException('Camera start cancelled', 'AbortError');
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720, facingMode: "user" },
      audio: false,
    });
    if (request !== generation) { stream.getTracks().forEach(track => track.stop()); checkCurrent(); }
    videoEl.srcObject = stream;
    await videoEl.play();
    checkCurrent();

    // Files are copied into public/mediapipe by "npm run setup", so this works offline.
    const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    checkCurrent();
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: "/mediapipe/hand_landmarker.task", delegate },
      runningMode: "VIDEO",
      numHands: 2,
    });
    try {
      pendingLandmarker = await HandLandmarker.createFromOptions(vision, options("GPU"));
    } catch {
      checkCurrent();
      pendingLandmarker = await HandLandmarker.createFromOptions(vision, options("CPU"));
    }
    checkCurrent();
    landmarker = pendingLandmarker;
    return video;
  } catch (error) {
    pendingLandmarker?.close();
    if (request === generation) stopHandTracker();
    throw error;
  }
}

export function getHands(now) {
  if (!landmarker || !video || video.readyState < 2) return [];
  // Frozen or disconnected cameras must not leave instruments holding notes.
  if (video.currentTime === lastVideoTime) return now - lastDetection < 250 ? lastHands : [];
  lastVideoTime = video.currentTime;
  lastDetection = now;

  const result = landmarker.detectForVideo(video, now);
  lastHands = normalizeHands(result, now, video.videoWidth / video.videoHeight || 1);
  return lastHands;
}

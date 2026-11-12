import { startHandTracker, getHands } from "../tracking/handTracker.js";
import { GESTURES } from "./gestureModel.js";

const video = document.querySelector("#camera");
const participantInput = document.querySelector("#participant");
const gestureSelect = document.querySelector("#gesture");
const startButton = document.querySelector("#start");
const captureButton = document.querySelector("#capture");
const downloadButton = document.querySelector("#download");
const status = document.querySelector("#status");
const handStatus = document.querySelector("#hand-status");
const counts = document.querySelector("#counts");

const samples = [];
const countByGesture = Object.fromEntries(GESTURES.map((label) => [label, 0]));
const MAX_FRAME_AGE_MS = 500;
let tracking = false;
let latestFrame = null;
let lastVideoTime = null;
let trackingFailure = null;

function cameraReady() {
  return tracking && video.srcObject?.active && video.readyState >= 2;
}

for (const label of GESTURES) {
  gestureSelect.add(new Option(label, label));
  const item = document.createElement("li");
  item.dataset.gesture = label;
  counts.append(item);
}

function renderCounts() {
  for (const item of counts.children) {
    const label = item.dataset.gesture;
    item.textContent = `${label}: ${countByGesture[label]}`;
  }
  downloadButton.disabled = samples.length === 0;
}

renderCounts();

startButton.addEventListener("click", async () => {
  startButton.disabled = true;
  captureButton.disabled = false;
  latestFrame = null;
  lastVideoTime = null;
  trackingFailure = null;
  handStatus.textContent = "";
  status.textContent = "Starting camera and hand tracking…";
  try {
    await startHandTracker(video);
    tracking = true;
    startButton.hidden = true;
    requestAnimationFrame(track);
  } catch (error) {
    console.error(error);
    tracking = false;
    latestFrame = null;
    trackingFailure = error?.message ?? "Camera or hand tracker could not start";
    video.srcObject?.getTracks().forEach((track) => track.stop());
    status.textContent = error?.name === "NotAllowedError"
      ? "Camera access was denied. Allow camera access and try again."
      : "Could not start hand tracking. Check the webcam and run npm run setup, then try again.";
    startButton.disabled = false;
  }
});

function track(now) {
  if (!tracking) return;
  if (!cameraReady()) {
    tracking = false;
    latestFrame = null;
    startButton.hidden = false;
    startButton.disabled = false;
    status.textContent = "Camera stopped. Start it again to capture.";
    handStatus.textContent = "";
    return;
  }
  // MediaPipe must see one monotonically timed call per new video frame.
  const videoTime = video.currentTime;
  if (videoTime !== lastVideoTime) {
    try {
      const hands = getHands(now);
      latestFrame = { hands, timestamp: now };
      lastVideoTime = videoTime;
      handStatus.textContent = hands.length === 1
        ? "One hand visible. Ready to capture."
        : `${hands.length} hands visible. Show exactly one hand to capture.`;
    } catch (error) {
      console.error(error);
      latestFrame = null;
      tracking = false;
      trackingFailure = error?.message ?? String(error);
      video.srcObject?.getTracks().forEach((track) => track.stop());
      startButton.hidden = false;
      startButton.disabled = false;
      status.textContent = `Hand tracking failed: ${trackingFailure}. Start the camera again.`;
      handStatus.textContent = "";
      return;
    }
  } else if (!latestFrame || now - latestFrame.timestamp > MAX_FRAME_AGE_MS) {
    handStatus.textContent = "Waiting for a new camera frame.";
  }
  requestAnimationFrame(track);
}

captureButton.addEventListener("click", () => {
  const participantId = participantInput.value.trim();
  const label = gestureSelect.value;
  if (trackingFailure) {
    status.textContent = `Capture rejected: hand tracking failed (${trackingFailure}). Start the camera again.`;
    return;
  }
  if (!cameraReady()) {
    status.textContent = "Capture rejected: camera is not ready. Start the camera again.";
    return;
  }
  if (!participantId) {
    status.textContent = "Enter a participant ID before capturing.";
    return;
  }
  if (!latestFrame) {
    status.textContent = "Capture rejected: no camera frame has been tracked yet.";
    return;
  }
  const age = performance.now() - latestFrame.timestamp;
  if (age < 0 || age > MAX_FRAME_AGE_MS) {
    status.textContent = "Capture rejected: the last camera frame is stale. Wait for a new frame.";
    return;
  }
  const { hands } = latestFrame;
  if (hands.length !== 1) {
    status.textContent = `Capture rejected: ${hands.length} hands detected. Show exactly one hand.`;
    return;
  }
  if (hands[0].points.length !== 21) {
    status.textContent = "Capture rejected: the detected hand has incomplete landmarks.";
    return;
  }

  samples.push({
    participantId,
    label,
    landmarks: hands[0].points.map(({ x, y, z }) => ({ x, y, z })),
  });
  countByGesture[label] += 1;
  renderCounts();
  status.textContent = `Captured ${label} for ${participantId}. ${samples.length} total samples.`;
});

downloadButton.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ samples }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "gestures.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
});

// Webcam + MediaPipe hand tracking. Returns up to 2 hands per frame.
// Each hand: { side: "Left" | "Right", score, points: [{x, y, z} x 21] }
// x and y go from 0 to 1 and are already mirrored to match the screen.
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

let landmarker = null;
let video = null;
let lastVideoTime = -1;
let lastHands = [];

export async function startHandTracker(videoEl) {
  video = videoEl;
  video.srcObject = await navigator.mediaDevices.getUserMedia({
    video: { width: 1280, height: 720, facingMode: "user" },
    audio: false,
  });
  await video.play();

  // Files are copied into public/mediapipe by "npm run setup", so this works offline.
  const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: "/mediapipe/hand_landmarker.task", delegate },
    runningMode: "VIDEO",
    numHands: 2,
  });
  try {
    landmarker = await HandLandmarker.createFromOptions(vision, options("GPU"));
  } catch {
    landmarker = await HandLandmarker.createFromOptions(vision, options("CPU"));
  }
  return video;
}

export function getHands(now) {
  if (!landmarker || video.readyState < 2) return lastHands;
  if (video.currentTime === lastVideoTime) return lastHands; // no new camera frame yet
  lastVideoTime = video.currentTime;

  const result = landmarker.detectForVideo(video, now);
  const handedness = result.handedness ?? result.handednesses ?? [];

  lastHands = result.landmarks.map((points, i) => {
    const label = handedness[i]?.[0]?.categoryName ?? "Unknown";
    return {
      // MediaPipe labels hands as if the image were mirrored; ours isn't, so swap.
      // Check this on day 1: raise your right hand and confirm it says "Right".
      side: label === "Left" ? "Right" : label === "Right" ? "Left" : label,
      score: handedness[i]?.[0]?.score ?? 0,
      points: points.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z })),
    };
  });
  return lastHands;
}

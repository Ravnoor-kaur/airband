// Copies MediaPipe's runtime files into public/ and downloads the hand model,
// so AirBand works offline. Run with: npm run setup
import { cp, mkdir, writeFile, access } from "node:fs/promises";

const DEST = "public/mediapipe";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

await mkdir(DEST, { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", `${DEST}/wasm`, { recursive: true });
console.log("Copied MediaPipe runtime files");

const modelPath = `${DEST}/hand_landmarker.task`;
try {
  await access(modelPath);
  console.log("Hand model already downloaded");
} catch {
  console.log("Downloading hand model…");
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  await writeFile(modelPath, Buffer.from(await res.arrayBuffer()));
  console.log("Hand model saved");
}

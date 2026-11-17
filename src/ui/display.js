// src/ui/display.js

const state = {
  instrument: "drums",
  hands: 0,
  fps: 0,
  recording: false,
  loopCount: 0
};

export function updateDisplay(data = {}) {
  Object.assign(state, data);

  const statusEl = document.querySelector("#status");

  if (!statusEl) return;

  statusEl.textContent =
    `Instrument: ${state.instrument} | ` +
    `Hands: ${state.hands} | ` +
    `FPS: ${Math.round(state.fps)} | ` +
    `Recording: ${state.recording ? "ON" : "OFF"} | ` +
    `Loops: ${state.loopCount}/4`;
}
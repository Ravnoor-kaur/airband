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

  const statusEl = document.querySelector("#readout");

  if (!statusEl) return;

  statusEl.textContent =
    `${state.camera ? 'Camera on' : 'Camera off'} | ` +
    `Hands: ${state.hands} | ` +
    `FPS: ${Math.round(state.fps)} | ` +
    `Recording: ${state.recording ? "ON" : "OFF"}`;
}

// On-screen display. Built by Moutushi.
const readout = document.querySelector("#readout");
const state = { instrument: "drums", hands: 0, fps: 0 };

export function updateDisplay(changes) {
  Object.assign(state, changes);
  document.querySelectorAll("#instruments button").forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.instrument === state.instrument))
  );
  const hands = state.hands === 1 ? "1 hand" : `${state.hands} hands`;
  readout.textContent = `${hands}, ${Math.round(state.fps)} fps`;
}

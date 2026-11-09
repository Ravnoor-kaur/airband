// Gesture model. Built by Tanveer.
// getGesture(hand) returns one of GESTURES, or null when not confident.
export const GESTURES = [
  "fist", "palm", "rock", "peace", "thumbs_up",
  "chord_c", "chord_g", "chord_am", "chord_f", "none",
];

export const GESTURE_TO_INSTRUMENT = {
  fist: "drums",
  palm: "piano",
  rock: "guitar",
  peace: "theremin",
};

export async function loadGestureModel() {
  // TODO: load the TensorFlow.js model from /model/model.json
}

export function getGesture(hand) {
  // TODO: normalize hand.points (wrist at origin, scale by hand size),
  // run the model, and only return a label after 5 frames in a row above 80% confidence.
  return null;
}

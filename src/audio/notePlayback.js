// Playback is exclusive with live input because the engine shares one PolySynth.
export function createNotePlayback({ playNote, releaseNote, playSound }) {
  const held = new Set();
  return {
    handle(event) {
      if (event.type === 'drum') playSound(event.value, event.volume ?? 1);
      else if (event.type === 'noteOn') {
        held.add(event.value);
        playNote(event.value, event.volume ?? 0.8);
      } else if (event.type === 'noteOff') {
        releaseNote(event.value);
        held.delete(event.value);
      }
    },
    releaseAll() { held.forEach(releaseNote); held.clear(); },
  };
}

// Own live instrument lifecycle only. Playback has its own owner and is never
// stopped by an instrument/mode change or camera shutdown.
export function createPerformanceSession(instruments, isReady, initial = 'drums') {
  let name = initial;
  return {
    get name() { return name; },
    get active() { return instruments[name]; },
    switchTo(next) {
      if (!instruments[next] || next === name) return false;
      instruments[name].stop();
      name = next;
      if (isReady()) instruments[name].start();
      return true;
    },
    setMode(mode) {
      instruments.piano.setMode(mode);
      instruments.guitar.setMode(mode);
    },
    resetLive() {
      instruments[name].stop();
      if (isReady()) instruments[name].start();
    },
  };
}

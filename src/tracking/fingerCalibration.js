import { FINGERS, SIDES, createFingerProfile, measureFingers } from './fingerState.js';
export const sharedFingerProfile = createFingerProfile();

// Optional, session-only calibration. No frames or landmarks are persisted.
export function createFingerCalibration(profile, { durationMs = 650, minSamples = 8, maxSpread = 0.1 } = {}) {
  let phase = 'idle', message = 'Optional: tune finger curls to your hands.', progress = 0;
  let samples = [], started = null, lastSample = -Infinity, open = null;
  const keys = SIDES.flatMap(side => FINGERS.map(f => `${side}:${f}`));
  function clearWindow() { samples = []; started = null; progress = 0; lastSample = -Infinity; }
  return {
    get phase() { return phase; }, get message() { return message; }, get progress() { return progress; },
    get active() { return ['open','readyClosed','closed'].includes(phase); },
    start() { phase = 'open'; open = null; clearWindow(); message = 'Show both open hands and hold them still.'; },
    captureClosed() { if (phase === 'readyClosed') { phase = 'closed'; clearWindow(); message = 'Curl all ten fingers, including thumbs. Hold still.'; } },
    cancel() { phase = 'idle'; clearWindow(); message = 'Calibration cancelled. Previous settings kept.'; },
    reset() { profile.thresholds = {}; profile.revision++; phase = 'idle'; clearWindow(); message = 'Default finger sensitivity restored.'; },
    update(hands, now) {
      if (!['open','closed'].includes(phase)) return false;
      const row = {};
      let stamp = Infinity;
      for (const side of SIDES) {
        const matches = hands.filter(h => h.side === side && (h.score ?? 1) >= 0.75);
        const hand = matches.length === 1 ? matches[0] : null;
        if (!hand || now - (hand.frameTime ?? now) > 160) { clearWindow(); return false; }
        stamp = Math.min(stamp, hand.frameTime ?? now);
        const measured = measureFingers(hand);
        for (const f of FINGERS) {
          if (!Number.isFinite(measured[f])) { clearWindow(); return false; }
          row[`${side}:${f}`] = measured[f];
        }
      }
      if (stamp <= lastSample) return false;
      if (stamp - lastSample > 160 && samples.length) clearWindow();
      lastSample = stamp;
      samples.push(row);
      // A moving pose restarts the short capture window, rather than averaging it.
      if (keys.some(k => Math.max(...samples.map(s => s[k])) - Math.min(...samples.map(s => s[k])) > maxSpread)) {
        samples = [row]; started = stamp;
      }
      started ??= stamp;
      progress = Math.min(1, (stamp - started) / durationMs);
      if (progress < 1 || samples.length < minSamples) return false;
      const mean = Object.fromEntries(keys.map(k => [k, samples.reduce((sum,s) => sum + s[k], 0) / samples.length]));
      if (phase === 'open') {
        open = mean; phase = 'readyClosed'; clearWindow(); message = 'Open hands captured. Curl your fingers, then choose Capture curls.';
      } else {
        if (keys.some(k => mean[k] - open[k] < 0.16)) {
          clearWindow(); message = 'Curls were too similar to open hands. Curl each finger more, or cancel to use defaults.'; return false;
        }
        profile.thresholds = Object.fromEntries(keys.map(k => [k, { press: open[k] + (mean[k]-open[k])*0.65, release: open[k] + (mean[k]-open[k])*0.35 }]));
        profile.revision++; phase = 'complete'; clearWindow(); message = 'Calibration applied to both Easy instruments. Open your hands to begin.';
        return true;
      }
      return false;
    },
  };
}

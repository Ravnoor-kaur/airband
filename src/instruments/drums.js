// Air drums: hit a pad with a fast downward finger motion.
import { createInstrument } from "./instrument.js";
<<<<<<< HEAD
import { makeSpeedTracker, inZone, POINTS } from "../tracking/motion.js";
import { playSound } from "../audio/audioEngine.js";
import { showHit } from "../ui/effects.js";
import { recordEvent } from "../audio/looper.js";
=======
import { inZone, POINTS } from "../tracking/motion.js";
import { playSound } from "../audio/audioEngine.js";
import { showHit } from "../ui/effects.js";
>>>>>>> 79604d93f4ae7f19bf6578224d9bb8b8d7b4ca16

// Pads are in 0–1 screen units.
const PADS = [
    { name: "hihat", label: "Hi-hat", x: 0.05, y: 0.55, w: 0.2, h: 0.3 },
    { name: "snare", label: "Snare", x: 0.28, y: 0.6, w: 0.2, h: 0.3 },
    { name: "kick", label: "Kick", x: 0.52, y: 0.6, w: 0.2, h: 0.3 },
    { name: "cymbal", label: "Cymbal", x: 0.75, y: 0.55, w: 0.2, h: 0.3 },
];
const trackers = {
  left: makeSpeedTracker(),
  right: makeSpeedTracker(),
};

const cooldowns = {
  hihat: 0,
  snare: 0,
  kick: 0,
  cymbal: 0,
};

const HIT_THRESHOLD = 1.5;
const COOLDOWN_MS = 150;

// Tuning: press D while playing to see live finger speeds, then adjust these.
const HIT_SPEED = 1.0;   // downward speed (screen-heights per second) needed for a hit
const MAX_SPEED = 4;     // speed that plays at full volume
const COOLDOWN_MS = 150; // ignore repeat hits on the same pad for this long
const FLASH_MS = 120;    // how long a pad lights up after a hit
const GAP_MS = 250;      // remember a hand through tracking dropouts this short

<<<<<<< HEAD
  update(hands, now) {

  for (const hand of hands) {

   const tip = hand.points?.[POINTS.INDEX_TIP];

	if (!tip) continue;

    const tracker =
      trackers[hand.side] || trackers.left;

    const velocity = tracker(tip, now);

    for (const pad of PADS) {

      if (!inZone(tip, pad)) continue;

      if (velocity.vy < HIT_THRESHOLD) continue;

      if (now - cooldowns[pad.name] < COOLDOWN_MS)
        continue;

      cooldowns[pad.name] = now;

      const volume = Math.min(
        velocity.vy / 4,
        1
      );

      playSound(pad.name, volume);
	recordEvent("drum", pad.name,volume);

      showHit(
        tip.x,
        tip.y,
        "#ffb84d"
      );
    }
  }
},
     
=======
const lastTip = new Map(); // hand side -> { x, y, t } of the index fingertip
const lastHit = new Map(); // pad name -> time of last hit
let debug = false;
let debugInfo = [];
>>>>>>> 79604d93f4ae7f19bf6578224d9bb8b8d7b4ca16

window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "d") debug = !debug;
});

// Did the fingertip pass through the pad's top edge between two frames?
function crossedTop(prev, tip, pad) {
    if (!(prev.y < pad.y && tip.y >= pad.y)) return false;
    const t = (pad.y - prev.y) / (tip.y - prev.y);
    const x = prev.x + t * (tip.x - prev.x);
    return x >= pad.x && x <= pad.x + pad.w;
}

export default createInstrument({
    name: "drums",

    update(hands, now) {
        debugInfo = [];
        for (const hand of hands) {
            const tip = hand.points[POINTS.INDEX_TIP];
            const prev = lastTip.get(hand.side);
            lastTip.set(hand.side, { x: tip.x, y: tip.y, t: now });

            // Hand just appeared (or was lost too long): no speed yet.
            if (!prev || now - prev.t > GAP_MS) continue;

            const vy = (tip.y - prev.y) / (Math.max(1, now - prev.t) / 1000);
            debugInfo.push({ tip, vy });
            if (vy < HIT_SPEED) continue;

            const pad = PADS.find((p) => inZone(tip, p) || crossedTop(prev, tip, p));
            if (!pad) continue;
            if (now - (lastHit.get(pad.name) ?? -Infinity) < COOLDOWN_MS) continue;

            lastHit.set(pad.name, now);
            const strength = (vy - HIT_SPEED) / (MAX_SPEED - HIT_SPEED);
            const volume = Math.min(1, 0.3 + 0.7 * strength); // soft hits still audible
            playSound(pad.name, volume);
            showHit(tip.x, Math.min(tip.y, pad.y + pad.h / 2));
        }
    },

    stop() {
        lastTip.clear();
    },

    draw(ctx) {
        const { width: w, height: h } = ctx.canvas;
        const now = performance.now();
        ctx.lineWidth = 3;
        ctx.font = `600 ${Math.round(h / 32)}px system-ui, sans-serif`;
        ctx.textAlign = "center";

        for (const pad of PADS) {
            const lit = now - (lastHit.get(pad.name) ?? -Infinity) < FLASH_MS;
            const cx = (pad.x + pad.w / 2) * w, cy = (pad.y + pad.h / 2) * h;
            ctx.beginPath();
            ctx.ellipse(cx, cy, (pad.w * w) / 2, (pad.h * h) / 2.6, 0, 0, Math.PI * 2);
            ctx.fillStyle = lit ? "rgba(255, 184, 77, 0.6)" : "rgba(255, 184, 77, 0.12)";
            ctx.fill();
            ctx.strokeStyle = "rgba(255, 184, 77, 0.8)";
            ctx.stroke();
            ctx.fillStyle = "#f4eefc";
            ctx.fillText(pad.label, cx, cy + 8);
        }

        if (debug) {
            ctx.font = `600 ${Math.round(h / 36)}px system-ui, sans-serif`;
            for (const { tip, vy } of debugInfo) {
                ctx.fillStyle = vy >= HIT_SPEED ? "#5ee0c8" : "#f4eefc";
                ctx.fillText(vy.toFixed(1), tip.x * w, tip.y * h - 24);
            }
        }
        ctx.textAlign = "start";
    },
});
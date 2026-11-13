// Air drums. Pads are in 0–1 screen units.
import { createInstrument } from "./instrument.js";
import { makeSpeedTracker, inZone, POINTS } from "../tracking/motion.js";
import { playSound } from "../audio/audioEngine.js";
import { showHit } from "../ui/effects.js";
import { recordEvent } from "../audio/looper.js";

const PADS = [
  { name: "hihat",  label: "Hi-hat", x: 0.05, y: 0.55, w: 0.2, h: 0.3 },
  { name: "snare",  label: "Snare",  x: 0.28, y: 0.6,  w: 0.2, h: 0.3 },
  { name: "kick",   label: "Kick",   x: 0.52, y: 0.6,  w: 0.2, h: 0.3 },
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

export default createInstrument({
  name: "drums",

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
     

  draw(ctx) {
    const { width: w, height: h } = ctx.canvas;
    ctx.lineWidth = 3;
    ctx.font = `600 ${Math.round(h / 32)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    for (const pad of PADS) {
      const cx = (pad.x + pad.w / 2) * w, cy = (pad.y + pad.h / 2) * h;
      ctx.beginPath();
      ctx.ellipse(cx, cy, (pad.w * w) / 2, (pad.h * h) / 2.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 184, 77, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 184, 77, 0.8)";
      ctx.stroke();
      ctx.fillStyle = "#f4eefc";
      ctx.fillText(pad.label, cx, cy + 8);
    }
    ctx.textAlign = "start";
  },
});

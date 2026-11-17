
// Air drums: hit a pad with a fast downward finger motion.
import { createInstrument } from "./instrument.js";
import { inZone, POINTS } from "../tracking/motion.js";
import { playSound } from "../audio/audioEngine.js";
import { showHit } from "../ui/effects.js";
import { recordEvent } from "../audio/looper.js";

// Pads are in 0–1 screen units.
const PADS = [
    { name: "hihat", label: "Hi-hat", x: 0.05, y: 0.55, w: 0.2, h: 0.3 },
    { name: "snare", label: "Snare", x: 0.28, y: 0.6, w: 0.2, h: 0.3 },
    { name: "kick", label: "Kick", x: 0.52, y: 0.6, w: 0.2, h: 0.3 },
    { name: "cymbal", label: "Cymbal", x: 0.75, y: 0.55, w: 0.2, h: 0.3 },
];

const HIT_SPEED = 1.0;
const MAX_SPEED = 4;
const COOLDOWN_MS = 150;
const FLASH_MS = 120;
const GAP_MS = 250;

const lastTip = new Map();
const lastHit = new Map();

let debug = false;
let debugInfo = [];

window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "d" && e.shiftKey && !e.repeat) {
        debug = !debug;
    }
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

            if (!tip) continue;

            const prev = lastTip.get(hand.side);

            lastTip.set(hand.side, {
                x: tip.x,
                y: tip.y,
                t: now
            });

            // Hand just appeared (or was lost too long): no speed yet.
            if (!prev || now - prev.t > GAP_MS) continue;

            const vy =
                (tip.y - prev.y) /
                (Math.max(1, now - prev.t) / 1000);

            debugInfo.push({ tip, vy });

            if (vy < HIT_SPEED) continue;

            const pad = PADS.find(
                (p) => inZone(tip, p) || crossedTop(prev, tip, p)
            );

            if (!pad) continue;

            if (now - (lastHit.get(pad.name) ?? -Infinity) < COOLDOWN_MS) {
                continue;
            }

            lastHit.set(pad.name, now);

            const strength =
                (vy - HIT_SPEED) / (MAX_SPEED - HIT_SPEED);

            const volume = Math.min(1, 0.3 + 0.7 * strength);

            // Play the drum sound.
            playSound(pad.name, volume);

            // Record the drum event if recording is active.
            recordEvent("drum", pad.name, volume);

            // Show the visual hit effect.
            showHit(
                tip.x,
                Math.min(tip.y, pad.y + pad.h / 2)
            );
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
            const lit =
                now - (lastHit.get(pad.name) ?? -Infinity) < FLASH_MS;

            const cx = (pad.x + pad.w / 2) * w;
            const cy = (pad.y + pad.h / 2) * h;

            ctx.beginPath();

            ctx.ellipse(
                cx,
                cy,
                (pad.w * w) / 2,
                (pad.h * h) / 2.6,
                0,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = lit
                ? "rgba(255, 184, 77, 0.6)"
                : "rgba(255, 184, 77, 0.12)";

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

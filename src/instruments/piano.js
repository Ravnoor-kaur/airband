import { createInstrument } from './instrument.js';
import { PIANO_KEYS } from './pianoController.js';
import { createPianoModes, EASY_PIANO_NOTES } from './pianoModes.js';
import { sharedFingerProfile } from '../tracking/fingerCalibration.js';
import { instrumentOutput } from '../audio/instrumentOutput.js';

const controller = createPianoModes(instrumentOutput, { profile: sharedFingerProfile });
export default createInstrument({
  name: 'piano', ...controller,
  draw(ctx) {
    const { width: w, height: h } = ctx.canvas;
    const pixel = w / (ctx.canvas.clientWidth || w);
    ctx.save();
    ctx.textAlign = 'left'; ctx.fillStyle = '#f4eefc';
    ctx.font = `600 ${Math.max(h * 0.048, 18 * pixel)}px system-ui`;
    ctx.fillText('Air Piano', w * 0.07, h * 0.13);
    ctx.fillStyle = '#b9add3'; ctx.font = `${Math.max(h * 0.025, 11 * pixel)}px system-ui`;
    const easy = controller.getMode() === 'easy';
    ctx.fillText(easy ? 'Easy Mode · Your fingers are the keys.' : 'Classic Mode · Curl over a key.', w * 0.07, h * 0.22);
    if (easy) {
      for (const [side, mapping] of Object.entries(EASY_PIANO_NOTES)) {
        const startX = side === 'Left' ? 0.07 : 0.54;
        ctx.fillStyle = '#b9add3'; ctx.textAlign = 'left';
        ctx.fillText(`Your ${side.toLowerCase()} hand`, startX * w, h * 0.3);
        Object.entries(mapping).forEach(([finger,note], i) => {
          const state = controller.getFingerStates()[side][finger];
          const x = startX + i * 0.078;
          ctx.fillStyle = state.pressed ? '#5ee0c8' : '#2a2143';
          ctx.fillRect(x*w, h*0.33, w*0.07, h*0.09);
          ctx.fillStyle = state.pressed ? '#1d1630' : '#f4eefc'; ctx.textAlign = 'center';
          ctx.fillText(note, (x+0.035)*w, h*0.39);
        });
      }
    }
    ctx.textAlign = 'center';
    for (const key of [...PIANO_KEYS.filter(k => !k.black), ...PIANO_KEYS.filter(k => k.black)]) {
      const lit = controller.activeNotes.has(key.note);
      ctx.fillStyle = lit ? '#5ee0c8' : key.black ? '#2a2143' : '#f4eefc';
      ctx.fillRect(key.x * w, key.y * h, key.w * w, key.h * h);
      ctx.strokeStyle = '#1d1630'; ctx.lineWidth = w * 0.002;
      ctx.strokeRect(key.x * w, key.y * h, key.w * w, key.h * h);
      ctx.fillStyle = key.black && !lit ? '#f4eefc' : '#1d1630';
      ctx.font = `600 ${Math.max(h * 0.026, 10 * pixel)}px system-ui`;
      ctx.fillText(key.note, (key.x + key.w / 2) * w, (key.y + key.h - 0.065) * h);
      ctx.font = `${Math.max(h * 0.021, 9 * pixel)}px system-ui`;
      ctx.fillText(key.shortcut.toUpperCase(), (key.x + key.w / 2) * w, (key.y + key.h - 0.025) * h);
    }
    ctx.restore();
  },
});

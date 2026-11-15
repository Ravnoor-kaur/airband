import { createInstrument } from './instrument.js';
import { createPiano, PIANO_KEYS } from './pianoController.js';
import { instrumentOutput } from '../audio/instrumentOutput.js';

const controller = createPiano(instrumentOutput);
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
    ctx.fillText('Straighten fingers, then curl over a key.', w * 0.07, h * 0.23);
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

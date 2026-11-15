import { createInstrument } from './instrument.js';
import { CHORDS, STRUM_ZONE } from './guitarController.js';
import { createGuitarModes } from './guitarModes.js';
import { sharedFingerProfile } from '../tracking/fingerCalibration.js';
import { instrumentOutput } from '../audio/instrumentOutput.js';
import { getGesture } from '../ml/gestureModel.js';

const controller = createGuitarModes(instrumentOutput, { getGesture, profile: sharedFingerProfile });
export default createInstrument({
  name: 'guitar',
  start: controller.start, stop: controller.stop, update: controller.update,
  selectChord: controller.selectChord, strum: controller.strum, setSensitivity: controller.setSensitivity,
  setMode: controller.setMode, getMode: controller.getMode,
  getFingerCount: controller.getFingerCount, isRightTracked: controller.isRightTracked,
  getChord: () => controller.chord,
  getDirection: () => controller.direction,
  draw(ctx) {
    const { width: w, height: h } = ctx.canvas;
    const pixel = w / (ctx.canvas.clientWidth || w);
    const chord = CHORDS[controller.chord], z = STRUM_ZONE;
    const easy = controller.getMode() === 'easy';
    const lit = performance.now() - controller.lastStrum < 160;
    ctx.save();
    ctx.textAlign = 'left'; ctx.fillStyle = '#f4eefc';
    ctx.font = `600 ${Math.max(h * 0.048, 18 * pixel)}px system-ui`;
    ctx.fillText('Air Guitar', w * 0.07, h * 0.13);
    ctx.font = `${Math.max(h * 0.025, 11 * pixel)}px system-ui`;
    ctx.fillStyle = '#b9add3';
    ctx.fillText(easy ? 'Easy Mode · Count, then strum.' : 'Classic Mode · Cross the strings.', w * 0.07, h * 0.22);
    ctx.font = `700 ${Math.max(h * 0.16, 32 * pixel)}px system-ui`;
    ctx.fillStyle = '#ffb84d'; ctx.fillText(controller.chord, w * 0.07, h * 0.5);
    ctx.fillStyle = '#f4eefc'; ctx.font = `600 ${Math.max(h * 0.036, 12 * pixel)}px system-ui`;
    ctx.fillText(chord.label, w * 0.07, h * 0.59);
    ctx.font = `${Math.max(h * 0.028, 11 * pixel)}px system-ui`; ctx.fillStyle = '#b9add3';
    ctx.fillText(chord.notes.join('  /  '), w * 0.07, h * 0.66);
    if (easy) ctx.fillText(controller.getFingerCount() === null ? 'Left hand: show fingers' : `Left hand: ${controller.getFingerCount()} extended`, w * 0.07, h * 0.76);
    ctx.fillStyle = lit ? 'rgba(94,224,200,0.22)' : 'rgba(42,33,67,0.85)';
    ctx.fillRect(z.x * w, z.y * h, z.w * w, z.h * h);
    ctx.strokeStyle = lit ? '#5ee0c8' : '#b9add3'; ctx.lineWidth = 2;
    if (!easy) ctx.strokeRect(z.x * w, z.y * h, z.w * w, z.h * h);
    for (let i = 0; i < 6; i++) {
      const y = (0.45 + i * 0.04) * h;
      ctx.strokeStyle = lit ? '#5ee0c8' : '#ffb84d'; ctx.lineWidth = 1 + i * 0.35;
      ctx.beginPath(); ctx.moveTo(z.x * w, y); ctx.lineTo((z.x + z.w) * w, y); ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#f4eefc'; ctx.font = `${Math.max(h * 0.027, 11 * pixel)}px system-ui`;
    ctx.fillText(easy ? 'Strum anywhere in view' : 'Right hand: strum here', (z.x + z.w / 2) * w, h * 0.28);
    ctx.fillText(controller.direction ? `${controller.direction === 'down' ? '↓ Down' : '↑ Up'} strum` : 'Ready to strum', (z.x + z.w / 2) * w, h * 0.88);
    if (controller.handPosition) {
      ctx.fillStyle = '#5ee0c8'; ctx.beginPath();
      ctx.arc(controller.handPosition.x * w, controller.handPosition.y * h, h * 0.015, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
});

import { PIANO_KEYS, PIANO_SHORTCUTS, hitPianoKey } from '../instruments/pianoController.js';
import { CHORDS, STRUM_ZONE } from '../instruments/guitarController.js';
import { EASY_PIANO_NOTES } from '../instruments/pianoModes.js';

// Input listeners are installed once. Instruments only own musical state.
export function setupInstrumentControls({ canvas, piano, guitar, current, canPlay, cameraReady, switchInstrument, setMode, panic }) {
  const pianoPanel = document.querySelector('#piano-controls');
  const guitarPanel = document.querySelector('#guitar-controls');
  const keyboard = document.querySelector('#piano-keys');
  const chordButtons = document.querySelector('#chord-buttons');
  const pointers = new Map();
  const keys = [];
  const fingerLabels = [];
  const elements = Object.fromEntries(['mode-controls','mode-hint','piano-range','piano-instructions','guitar-instructions',
    'hand-layouts','active-notes','calibration-controls','calibrate','capture-curls','cancel-calibration','reset-calibration',
    'calibration-progress','calibration-status','guitar-tracking','classic-guitar-note'].map(id => [id,document.getElementById(id)]));
  const setText = (element,text) => { if (element.textContent !== text) element.textContent = text; };
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  modeButtons.forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
  for (const [side,mapping] of Object.entries(EASY_PIANO_NOTES)) {
    const panel = document.createElement('section'), heading = document.createElement('h3'), list = document.createElement('ul');
    heading.textContent = `Your ${side.toLowerCase()} hand`; panel.append(heading,list);
    for (const [finger,note] of Object.entries(mapping)) {
      const item=document.createElement('li'), label=document.createElement('span'), pitch=document.createElement('strong'), state=document.createElement('span');
      label.textContent=finger[0].toUpperCase()+finger.slice(1); pitch.textContent=note; state.textContent='Not tracked'; state.className='finger-state';
      item.append(label,pitch,state); list.append(item); fingerLabels.push({item,state,side,finger});
    }
    elements['hand-layouts'].append(panel);
  }
  elements.calibrate.addEventListener('click', () => { if (cameraReady() && canPlay()) piano.startCalibration(); });
  elements['capture-curls'].addEventListener('click', () => piano.calibration.captureClosed());
  elements['cancel-calibration'].addEventListener('click', () => piano.cancelCalibration());
  elements['reset-calibration'].addEventListener('click', () => piano.resetCalibration());
  for (const key of PIANO_KEYS) {
    const button = document.createElement('button');
    button.textContent = `${key.note} ${key.shortcut.toUpperCase()}`;
    button.className = key.black ? 'piano-key black' : 'piano-key';
    button.setAttribute('aria-label', `${key.note}, keyboard ${key.shortcut.toUpperCase()}`);
    const source = `button:${key.note}`;
    button.addEventListener('pointerdown', e => {
      if (!canPlay()) return;
      e.preventDefault(); button.focus(); button.setPointerCapture(e.pointerId); piano.press(source, key.note);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, () => piano.release(source));
    button.addEventListener('keydown', e => {
      if ([' ', 'Enter'].includes(e.key) && canPlay()) { e.preventDefault(); if (!e.repeat) piano.press(source, key.note); }
    });
    button.addEventListener('keyup', e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); piano.release(source); } });
    button.addEventListener('blur', () => piano.release(source));
    // Screen readers may activate a button without generating keyboard events.
    button.addEventListener('click', e => {
      if (e.detail === 0 && canPlay()) { piano.press(source, key.note); setTimeout(() => piano.release(source), 180); }
    });
    keyboard.append(button); keys.push([button, key.note]);
  }
  const chords = Object.keys(CHORDS).map((chord, i) => {
    const button = document.createElement('button');
    button.textContent = `${chord} · ${['Z', 'X', 'C', 'V'][i]}`;
    button.setAttribute('aria-label', `${CHORDS[chord].label}, keyboard ${['Z', 'X', 'C', 'V'][i]}`);
    button.addEventListener('click', () => guitar.selectChord(chord));
    chordButtons.append(button); return [button, chord];
  });
  for (const direction of ['up', 'down']) document.querySelector(`#strum-${direction}`).addEventListener('click', () => {
    if (canPlay()) guitar.strum(direction, performance.now());
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { panic(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const name = ['drums', 'piano', 'guitar', 'theremin'][Number(e.key) - 1];
    if (name && !e.repeat) { switchInstrument(name); return; }
    if (!canPlay()) return;
    const key = e.key.toLowerCase();
    if (current() === 'piano') {
      const index = PIANO_SHORTCUTS.indexOf(key);
      if (index !== -1) { e.preventDefault(); if (!e.repeat) piano.press(`key:${key}`, PIANO_KEYS[index].note); }
    } else if (current() === 'guitar') {
      const chord = { z: 'C', x: 'G', c: 'Am', v: 'F' }[key];
      if (chord) guitar.selectChord(chord);
      if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault(); if (!e.repeat) guitar.strum(e.key === 'ArrowUp' ? 'up' : 'down', performance.now());
      }
    }
  });
  window.addEventListener('keyup', e => piano.release(`key:${e.key.toLowerCase()}`));
  function position(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  }
  canvas.addEventListener('pointerdown', e => {
    if (!canPlay()) return;
    const p = position(e);
    if (current() === 'piano') {
      canvas.setPointerCapture(e.pointerId);
      const key = hitPianoKey(p.x, p.y);
      pointers.set(e.pointerId, key?.note);
      if (key) piano.press(`pointer:${e.pointerId}`, key.note);
    } else if (current() === 'guitar') {
      const z = STRUM_ZONE;
      if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) guitar.strum(e.shiftKey ? 'up' : 'down', performance.now());
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const p = position(e), key = hitPianoKey(p.x, p.y);
    if (key?.note !== pointers.get(e.pointerId)) piano.release(`pointer:${e.pointerId}`);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, e => {
    piano.release(`pointer:${e.pointerId}`); pointers.delete(e.pointerId);
  });
  document.querySelector('#sensitivity').addEventListener('input', e => {
    const value = Number(e.target.value) / 100;
    piano.setSensitivity(value); guitar.setSensitivity(value);
  });
  return {
    refresh() {
      const supported = ['piano','guitar'].includes(current()), easy = piano.getMode() === 'easy';
      elements['mode-controls'].hidden = !supported;
      modeButtons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.mode === piano.getMode())));
      setText(elements['mode-hint'], easy ? 'Play anywhere. Instrument switching uses buttons or 1–4.' : 'Use the keyboard areas and strumming zone.');
      elements['hand-layouts'].hidden = !easy;
      elements['calibration-controls'].hidden = !easy;
      elements['classic-guitar-note'].hidden = easy;
      elements['guitar-tracking'].hidden = !easy;
      setText(elements['piano-range'], easy ? 'Ten fingers, C4–E5' : 'Classic keyboard, C4–B4');
      setText(elements['piano-instructions'], easy ? 'Hold your palms toward the camera. Curl a finger to play; straighten it to stop. No need to aim at keys.' : 'Straighten your fingers, then curl them over a key. Lift or leave the key to stop.');
      setText(elements['guitar-instructions'], easy ? 'Left hand: show 1, 2, 3 or 4 fingers for C, G, Am or F. Right hand: strum up or down anywhere in view.' : 'Choose a chord, then move your right index finger up or down through the string zone.');
      for (const {item,state,side,finger} of fingerLabels) {
        const value = piano.getFingerStates()[side][finger];
        item.dataset.state = value.pressed ? 'curled' : value.known ? 'extended' : 'unknown';
        setText(state, value.known ? (value.pressed ? 'Curled' : 'Extended') : value.pressed ? 'Releasing' : 'Not tracked');
      }
      setText(elements['active-notes'], `Active notes: ${[...piano.activeNotes].join(', ') || 'none'}`);
      const calibration = piano.calibration;
      elements.calibrate.disabled = !cameraReady() || !canPlay() || calibration.active;
      elements['capture-curls'].hidden = calibration.phase !== 'readyClosed';
      elements['cancel-calibration'].hidden = !calibration.active;
      elements['calibration-progress'].hidden = !['open','closed'].includes(calibration.phase);
      elements['calibration-progress'].value = calibration.progress;
      setText(elements['calibration-status'], cameraReady() ? calibration.message : 'Enable the camera to calibrate. Default settings are ready.');
      setText(elements['guitar-tracking'], `Left hand: ${guitar.getFingerCount() === null ? 'not tracked or settling' : `${guitar.getFingerCount()} fingers extended`}. Right hand: ${guitar.isRightTracked() ? 'tracked' : 'not tracked'}.${guitar.getDirection() ? ` Last strum: ${guitar.getDirection()}.` : ''}`);
      pianoPanel.hidden = current() !== 'piano'; guitarPanel.hidden = current() !== 'guitar';
      document.querySelector('#sensitivity-control').hidden = !['piano', 'guitar'].includes(current());
      for (const [button, note] of keys) {
        button.classList.toggle('sounding', piano.activeNotes.has(note)); button.disabled = !canPlay();
      }
      for (const [button, chord] of chords) button.setAttribute('aria-pressed', String(guitar.getChord() === chord));
      document.querySelector('#chord-readout').textContent = `${CHORDS[guitar.getChord()].label}: ${CHORDS[guitar.getChord()].notes.join(', ')}`;
      document.querySelectorAll('[id^="strum-"]').forEach(button => { button.disabled = !canPlay(); });
    },
    reset() { pointers.clear(); },
  };
}

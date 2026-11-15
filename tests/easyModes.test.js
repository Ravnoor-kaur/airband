import test from 'node:test';
import assert from 'node:assert/strict';
import { createPianoModes, EASY_PIANO_NOTES } from '../src/instruments/pianoModes.js';
import { createGuitarModes } from '../src/instruments/guitarModes.js';
import { createPalmStrummer } from '../src/tracking/palmStrummer.js';
import { createFingerCalibration } from '../src/tracking/fingerCalibration.js';
import { createFingerProfile, createFingerState } from '../src/tracking/fingerState.js';
import { createHandIdentity, normalizeHands } from '../src/tracking/handIdentity.js';
import { makeHand, FINGER_NAMES, output } from './fixtures/hands.js';
function frames(instrument, hands, from, to, step = 30) {
  for (let t = from; t <= to; t += step) instrument.update(typeof hands === 'function' ? hands(t) : hands, t);
}

test('Easy Piano maps each physical finger correctly, independent of screen position', () => {
  assert.deepEqual(EASY_PIANO_NOTES, {
    Left: { pinky:'C4',ring:'D4',middle:'E4',index:'F4',thumb:'G4' },
    Right: { thumb:'A4',index:'B4',middle:'C5',ring:'D5',pinky:'E5' },
  });
  for (const side of ['Left','Right']) for (const finger of FINGER_NAMES) {
    const out = output(), piano = createPianoModes(out); piano.start();
    frames(piano, [makeHand({ side, x: side === 'Left' ? 0.85 : 0.15 })], 0, 180);
    frames(piano, [makeHand({ side, curled:[finger], x:side === 'Left' ? 0.85 : 0.15 })], 210, 600);
    assert.deepEqual(out.events, [['on', EASY_PIANO_NOTES[side][finger]]]);
    frames(piano, [makeHand({ side, x:side === 'Left' ? 0.85 : 0.15 })], 630, 750);
    assert.deepEqual(out.events.at(-1), ['off', EASY_PIANO_NOTES[side][finger]]);
  }
});
test('Easy Piano polyphony, temporary loss tolerance, partial loss and stop cleanup', () => {
  const out = output(), piano = createPianoModes(out); piano.start();
  const hands = [makeHand({side:'Left',x:0.2}),makeHand({side:'Right',x:0.8})];
  frames(piano,hands,0,180);
  const closed = [makeHand({side:'Left',x:0.2,curled:FINGER_NAMES}),makeHand({side:'Right',x:0.8,curled:FINGER_NAMES})];
  frames(piano,closed,210,390); assert.equal(piano.activeNotes.size,10);
  piano.update([],420); assert.equal(piano.activeNotes.size,10);
  frames(piano,[closed[1]],450,570); assert.equal(piano.activeNotes.size,5);
  piano.stop(); piano.stop();
  assert.equal(piano.activeNotes.size,0);
  assert.equal(out.events.filter(e=>e[0]==='on').length,10);
  assert.equal(out.events.filter(e=>e[0]==='off').length,10);
});
test('Easy to Classic mode change releases notes, preserves fallbacks and resets gestures', () => {
  const out = output(), piano = createPianoModes(out); piano.start();
  frames(piano,[makeHand({curled:['index']})],0,300);
  piano.setMode('classic'); assert.equal(piano.activeNotes.size,0);
  piano.press('key:w','C#4'); assert.equal(piano.activeNotes.has('C#4'),true);
  piano.setMode('easy'); assert.equal(piano.activeNotes.size,0);
  piano.press('pointer:1','D4'); piano.release('pointer:1');
  assert.deepEqual(out.events.slice(-2),[['on','D4'],['off','D4']]);
  piano.update([],400); assert.equal(piano.activeNotes.size,0);
});
for (const [count,chord] of [[1,'C'],[2,'G'],[3,'Am'],[4,'F']]) {
  test(`Easy Guitar selects ${chord} from ${count} extended fingers with any combination`, () => {
    for (let offset=0;offset<5;offset++) {
      const curled = Array.from({length:5-count},(_,i)=>FINGER_NAMES[(i+offset)%5]);
      const out = output(), guitar = createGuitarModes(out); guitar.start(); guitar.selectChord('Am');
      frames(guitar,[makeHand({curled})],0,650);
      assert.equal(guitar.chord,chord); assert.deepEqual(out.events,[]);
    }
  });
}
test('Easy Guitar latches chords, ignores zero/five/unstable poses, and honors keyboard selection over a held pose', () => {
  const out = output(), guitar = createGuitarModes(out); guitar.start(); guitar.selectChord('F');
  frames(guitar,[makeHand()],0,600); frames(guitar,[makeHand({curled:FINGER_NAMES})],630,1200);
  assert.equal(guitar.chord,'F');
  frames(guitar,t=>[makeHand({curled: t%120<60 ? ['ring','pinky'] : ['middle','ring','pinky']})],1230,1800);
  assert.equal(guitar.chord,'F');
  frames(guitar,[makeHand({curled:['middle','ring','pinky']})],1830,2400); assert.equal(guitar.chord,'G');
  guitar.selectChord('C'); frames(guitar,[makeHand({curled:['middle','ring','pinky']})],2430,3000);
  assert.equal(guitar.chord,'C'); assert.deepEqual(out.events,[]);
});
test('Easy Guitar strums away from the classic zone and never from stationary hands', () => {
  const out = output(), guitar = createGuitarModes(out); guitar.start();
  frames(guitar,[makeHand({side:'Right',x:0.2,y:0.3})],0,300);
  assert.deepEqual(out.events,[]);
  frames(guitar,t=>[makeHand({side:'Right',x:0.2,y:0.3+(t-300)*0.002})],330,450);
  assert.equal(guitar.direction,'down'); assert.equal(out.events.filter(e=>e[0]==='on').length,3);
  frames(guitar,[makeHand({side:'Right',x:0.2,y:0.6})],480,660);
  frames(guitar,t=>[makeHand({side:'Right',x:0.2,y:0.6-(t-660)*0.002})],690,810);
  assert.equal(guitar.direction,'up'); assert.equal(out.events.filter(e=>e[0]==='on').length,6);
  guitar.stop(); assert.equal(out.events.filter(e=>e[0]==='off').length,6);
});
test('natural strums reject jitter, slow drift, held movement, cooldown reversals and lost tracking', () => {
  const motion = createPalmStrummer({smoothingMs:1});
  const p = y => ({ x:0.1,y,scale:0.15 });
  for(let t=0;t<300;t+=30) assert.equal(motion.update(p(0.4+(t%60?0.005:0)),t),null);
  assert.equal(motion.update(p(0.52),330),'down');
  assert.equal(motion.update(p(0.65),360),null);
  assert.equal(motion.update(p(0.4),390),null); // cooldown consumes the reversal
  motion.update(null,420);
  assert.equal(motion.update(p(0.8),450),null);
  motion.reset();
  for(let t=0;t<3000;t+=30) assert.equal(motion.update(p(0.1+t*0.00005),t),null);
});
test('Classic Guitar zone behavior and mode cleanup remain available', () => {
  const out = output(), guitar = createGuitarModes(out); guitar.start(); guitar.setMode('classic');
  const hand = y => { const h=makeHand({side:'Right'}); h.points[8]={x:0.7,y,z:0}; return h; };
  guitar.update([hand(0.4)],0); guitar.update([hand(0.7)],100);
  assert.equal(guitar.direction,'down'); assert.equal(out.events.length,3);
  guitar.setMode('easy'); assert.equal(out.events.length,6);
  guitar.update([hand(0.4)],120); assert.equal(out.events.length,6);
});
test('Tasks labels stay physical while only screen x is mirrored', () => {
  const h=makeHand({side:'Left'});
  const [normalized] = normalizeHands({landmarks:[h.points],worldLandmarks:[h.worldPoints],handedness:[[{categoryName:'Left',score:.99}]]},123,16/9);
  assert.equal(normalized.side,'Left'); assert.equal(normalized.points[8].x,1-h.points[8].x);
  assert.equal(normalized.worldPoints,h.worldPoints); assert.equal(normalized.frameTime,123);
});
test('identity filtering rejects low confidence, duplicate labels and label flicker', () => {
  const ids=createHandIdentity(); const h=makeHand({side:'Left'});
  assert.equal(ids.update([h],0).length,0); assert.equal(ids.update([h],120).length,1);
  assert.equal(ids.update([{...h,side:'Right'}],150).length,0);
  assert.equal(ids.update([{...h,score:.4}],180).length,0);
  assert.equal(ids.update([h,h],210).length,0);
  assert.equal(ids.update([h],240)[0].side,'Left');
});
test('stale camera samples cannot accumulate debounce or sustain a note', () => {
  const detector=createFingerState();
  const h=makeHand({curled:['index'],frameTime:0});
  detector.update([h],0); detector.update([h],90); assert.equal(detector.state.Left.index.pressed,false);
  detector.update([{...h,frameTime:100}],100); assert.equal(detector.state.Left.index.pressed,true);
  detector.update([{...h,frameTime:100}],300); assert.equal(detector.state.Left.index.pressed,false);
});
test('optional calibration derives per-finger thresholds, rejects indistinguishable poses, cancels and resets', () => {
  const profile=createFingerProfile(), calibration=createFingerCalibration(profile);
  const both=curled=>[makeHand({side:'Left',curled}),makeHand({side:'Right',curled})];
  calibration.start(); frames(calibration,both([]),0,700,50);
  assert.equal(calibration.phase,'readyClosed'); calibration.captureClosed();
  frames(calibration,both([]),750,1450,50); assert.equal(calibration.phase,'closed'); assert.deepEqual(profile.thresholds,{});
  frames(calibration,both(FINGER_NAMES),1500,2250,50);
  assert.equal(calibration.phase,'complete'); assert.equal(Object.keys(profile.thresholds).length,10);
  for(const t of Object.values(profile.thresholds)) assert.ok(t.press>t.release);
  calibration.start(); calibration.cancel(); assert.equal(Object.keys(profile.thresholds).length,10);
  calibration.reset(); assert.deepEqual(profile.thresholds,{});
});

test('Classic Piano webcam hit detection remains reachable through the mode selector controller', () => {
  const out=output(), piano=createPianoModes(out); piano.start(); piano.setMode('classic');
  const h=makeHand(); h.points[8]={x:.12,y:.8,z:0}; h.points[6]={x:.12,y:.83,z:0};
  piano.update([h],0); h.points[6].y=.75;
  piano.update([h],30); piano.update([h],90);
  assert.deepEqual(out.events,[['on','C4']]);
  h.points[6].y=.83; piano.update([h],120);
  assert.deepEqual(out.events.at(-1),['off','C4']);
});
test('one missing fingertip releases only its note after tolerance', () => {
  const out=output(), piano=createPianoModes(out); piano.start();
  const h=makeHand({curled:['index','middle']}); frames(piano,[h],0,300);
  h.worldPoints[8]=null;
  frames(piano,[h],330,510);
  assert.equal(piano.activeNotes.has('F4'),false); assert.equal(piano.activeNotes.has('E4'),true);
});
test('Guitar reacquisition cannot strum across a missing-hand gap', () => {
  const out=output(), guitar=createGuitarModes(out); guitar.start();
  frames(guitar,[makeHand({side:'Right',x:.8,y:.2})],0,300);
  guitar.update([],330);
  frames(guitar,[makeHand({side:'Right',x:.8,y:.7})],360,900);
  assert.deepEqual(out.events,[]);
});
test('crossing hands may be withheld, but their physical labels never swap', () => {
  const ids=createHandIdentity();
  for(let t=0;t<=180;t+=30) ids.update([makeHand({side:'Left',x:.2}),makeHand({side:'Right',x:.8})],t);
  for(let t=210;t<=600;t+=30) {
    const shift=Math.min(.6,(t-180)*.002);
    const hands=[makeHand({side:'Left',x:.2+shift}),makeHand({side:'Right',x:.8-shift})];
    for(const result of ids.update(hands,t)) {
      assert.equal(result.points[0].x,hands.find(h=>h.side===result.side).points[0].x);
    }
  }
});
test('calibration does not capture missing or moving hands, nor duplicate camera frames', () => {
  const profile=createFingerProfile(), cal=createFingerCalibration(profile); cal.start();
  for(let t=0;t<=900;t+=50) cal.update([makeHand({frameTime:0}),makeHand({side:'Right',frameTime:0})],t);
  assert.equal(cal.phase,'open'); assert.deepEqual(profile.thresholds,{});
  for(let t=1000;t<=1900;t+=50) cal.update([makeHand()],t);
  assert.equal(cal.phase,'open');
  for(let t=2000;t<=3000;t+=50) cal.update([makeHand({curled:t%100?['index']:[]}),makeHand({side:'Right'})],t);
  assert.equal(cal.phase,'open'); assert.deepEqual(profile.thresholds,{});
});

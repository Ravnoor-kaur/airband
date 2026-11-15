import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestureRouter } from '../src/tracking/gestureRouter.js';
import { createPerformanceSession } from '../src/instruments/performanceSession.js';
import { createPianoModes } from '../src/instruments/pianoModes.js';
import { createGuitarModes } from '../src/instruments/guitarModes.js';
import { createNotePlayback } from '../src/audio/notePlayback.js';
import { smoothHands } from '../src/tracking/motion.js';
import { makeHand, output } from './fixtures/hands.js';

for (const instrument of ['piano','guitar']) test(`${instrument} Easy Mode cannot arm or execute pose navigation`, () => {
  const router=createGestureRouter({palm:'piano',peace:'theremin',fist:'drums',rock:'guitar'});
  const context={instrument,mode:'easy'};
  router.arm(true,context); assert.equal(router.armed,false);
  for(let t=0;t<2000;t+=50) assert.equal(router.update(['palm'],t,context),null);
  router.arm(true); assert.equal(router.update(['peace'],2100,context),null); assert.equal(router.armed,false);
});
test('explicit gesture navigation still works for Classic, Drums and Theremin', () => {
  for(const context of [{instrument:'piano',mode:'classic'},{instrument:'drums'},{instrument:'theremin'}]) {
    const router=createGestureRouter({rock:'guitar'}); router.arm(true,context);
    let target=null; for(let t=0;t<=700;t+=50) target=router.update(['rock'],t,context)||target;
    assert.equal(target,'guitar'); assert.equal(router.armed,false);
  }
});
test('session switching and camera/live reset release live voices without silencing playback', () => {
  const live=output(), playbackOut=output();
  const piano=createPianoModes(live), guitar=createGuitarModes(live);
  const drums={start(){},stop(){}}, theremin={start(){},stop(){}};
  const instruments={piano,guitar,drums,theremin};
  const session=createPerformanceSession(instruments,()=>true,'piano'); piano.start();
  const playback=createNotePlayback({playNote:playbackOut.noteOn,releaseNote:playbackOut.noteOff,playSound(){}});
  playback.handle({type:'noteOn',value:'G4'});
  piano.press('key:a','C4'); session.switchTo('guitar');
  assert.deepEqual(live.events,[['on','C4'],['off','C4']]);
  guitar.strum('down',0); session.setMode('classic');
  assert.equal(live.events.filter(e=>e[0]==='off').length,4);
  session.switchTo('piano'); piano.press('key:d','E4'); session.resetLive();
  assert.deepEqual(live.events.at(-1),['off','E4']);
  session.switchTo('drums'); session.switchTo('theremin');
  assert.equal(session.name,'theremin');
  assert.deepEqual(playbackOut.events,[['on','G4']]);
  playback.releaseAll(); assert.deepEqual(playbackOut.events.at(-1),['off','G4']);
});
test('smoothing tolerates partial landmarks and reacquisition', () => {
  smoothHands([]);
  const h=makeHand(); smoothHands([h]); h.points[8]=null;
  assert.equal(smoothHands([h])[0].points[8],null);
  assert.ok(smoothHands([makeHand()])[0].points[8]); smoothHands([]);
});

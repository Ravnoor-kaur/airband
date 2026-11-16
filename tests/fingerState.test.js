import test from 'node:test';
import assert from 'node:assert/strict';
import { measureFingers, createFingerState } from '../src/tracking/fingerState.js';
import { makeHand, FINGER_NAMES } from './fixtures/hands.js';

test('all fingers, including thumb opposition, distinguish open and curled poses', () => {
  for (const finger of FINGER_NAMES) {
    const open = measureFingers(makeHand());
    const curled = measureFingers(makeHand({ curled: [finger] }));
    assert.ok(open[finger] < 0.22, `${finger} open: ${open[finger]}`);
    assert.ok(curled[finger] > 0.42, `${finger} curled: ${curled[finger]}`);
    for (const other of FINGER_NAMES.filter(f => f !== finger)) assert.ok(curled[other] < 0.22);
  }
});
test('finger geometry is invariant to rotation, translation, reflection and uniform scale', () => {
  const baseline = measureFingers(makeHand({ curled: ['index','thumb'] }));
  for (const scale of [0.3, 1, 3]) {
    const h = makeHand({ curled: ['index','thumb'], scale, rotation: 1.4, x: 0.8, y: 0.8 });
    h.worldPoints.forEach(p => { p.x = -p.x; });
    const next = measureFingers(h);
    for (const f of FINGER_NAMES) assert.ok(Math.abs(next[f] - baseline[f]) < 1e-6);
  }
});
test('partial and degenerate landmarks are unknown, never guessed as curled', () => {
  const h = makeHand(); h.worldPoints[8] = null;
  assert.equal(measureFingers(h).index, null);
  const zero = makeHand(); zero.worldPoints = Array(21).fill({ x: 0, y: 0, z: 0 });
  assert.equal(measureFingers(zero).thumb, null);
});
test('finger state debounces, suppresses repeated frames and expires tracking loss', () => {
  const detector = createFingerState();
  detector.update([makeHand()], 0);
  detector.update([makeHand({ curled: ['index'] })], 40);
  assert.equal(detector.state.Left.index.pressed, false);
  detector.update([makeHand({ curled: ['index'] })], 110);
  assert.equal(detector.state.Left.index.pressed, true);
  detector.update([], 150);
  assert.equal(detector.state.Left.index.pressed, true);
  detector.update([], 300);
  assert.equal(detector.state.Left.index.pressed, false);
});

test('finger hysteresis retains state between press and release thresholds', () => {
  const h=makeHand({curled:['index']}), curl=measureFingers(h).index;
  const profile={thresholds:{'Left:index':{press:curl+0.1,release:curl-0.1}}};
  const detector=createFingerState({profile});
  detector.update([h],0); detector.update([h],80); assert.equal(detector.state.Left.index.pressed,false);
  profile.thresholds['Left:index'].press=curl-0.05;
  detector.update([h],100); detector.update([h],180); assert.equal(detector.state.Left.index.pressed,true);
  profile.thresholds['Left:index'].press=curl+0.1;
  detector.update([h],200); detector.update([h],280); assert.equal(detector.state.Left.index.pressed,true);
  detector.update([makeHand()],300); detector.update([makeHand()],360); assert.equal(detector.state.Left.index.pressed,false);
});
test('normalized landmark fallback respects camera aspect ratio', () => {
  const h=makeHand({curled:['ring','thumb']});
  const expected=measureFingers(h); delete h.worldPoints;
  h.aspectRatio=16/9; h.points.forEach(p=>{p.y*=16/9;});
  const measured=measureFingers(h);
  for(const f of FINGER_NAMES) assert.ok(Math.abs(expected[f]-measured[f])<1e-6);
});

// Synthetic geometry, not captured webcam data. World coordinates are isotropic.
export const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export function makeHand({ side = 'Left', curled = [], x = 0.3, y = 0.5, scale = 1, rotation = 0, score = 0.99, frameTime } = {}) {
  const p = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  p[0] = { x: 0, y: 0.15, z: 0 };
  for (const [f, root, px] of [['index',5,-0.075],['middle',9,-0.025],['ring',13,0.025],['pinky',17,0.075]]) {
    const bend = curled.includes(f);
    p[root] = { x: px, y: 0, z: 0 };
    p[root+1] = { x: px, y: -0.07, z: 0 };
    p[root+2] = { x: px, y: bend ? -0.07 : -0.12, z: bend ? -0.05 : 0 };
    p[root+3] = { x: px, y: bend ? -0.02 : -0.17, z: bend ? -0.05 : 0 };
  }
  p[1] = { x: -0.07, y: 0.1, z: 0 };
  p[2] = { x: -0.12, y: 0.05, z: 0 };
  p[3] = { x: -0.17, y: 0, z: 0 };
  p[4] = { x: -0.22, y: -0.05, z: 0 };
  if (curled.includes('thumb')) {
    p[3] = { x: -0.05, y: 0.03, z: -0.02 };
    p[4] = { x: 0.04, y: 0.01, z: -0.02 };
  }
  const worldPoints = p.map(v => ({ x: scale * (v.x * Math.cos(rotation) - v.y * Math.sin(rotation)),
    y: scale * (v.x * Math.sin(rotation) + v.y * Math.cos(rotation)), z: scale * v.z }));
  return { side, score, frameTime, aspectRatio: 1, worldPoints,
    points: worldPoints.map(v => ({ x: x + v.x, y: y + v.y, z: v.z })) };
}
export function output() {
  const events = [];
  return { events, noteOn: n => events.push(['on', n]), noteOff: n => events.push(['off', n]) };
}

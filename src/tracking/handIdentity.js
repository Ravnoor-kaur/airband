// Keep physical-hand labels; mirror only screen coordinates. MediaPipe Tasks
// receives the unmirrored video element, not the mirrored canvas preview.
export function normalizeHands(result, now, aspectRatio = 1) {
  const labels = result.handedness ?? result.handednesses ?? [];
  return (result.landmarks ?? []).map((points, i) => ({
    side: labels[i]?.[0]?.categoryName ?? 'Unknown',
    score: labels[i]?.[0]?.score ?? 0,
    points: points.map(p => p && ({ x: 1 - p.x, y: p.y, z: p.z })),
    worldPoints: result.worldLandmarks?.[i],
    frameTime: now,
    aspectRatio,
  }));
}

const valid = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
// Conservative identity gate for Easy modes. Ambiguous jumps/crossings produce a
// brief tracking gap instead of transferring a sustained note to the other hand.
export function createHandIdentity({ acquireMs = 120, lossMs = 260, maxStep = 0.28, minConfidence = 0.75 } = {}) {
  const tracks = new Map();
  let serial = 0;
  return {
    reset() { tracks.clear(); },
    update(hands, now) {
      for (const [side,t] of tracks) if (now - t.time > lossMs) tracks.delete(side);
      const before = new Map([...tracks].map(([side,track]) => [side, { ...track }]));
      const out = [];
      for (const side of ['Left','Right']) {
        const matches = hands.filter(h => h.side === side && (h.score ?? 1) >= minConfidence && valid(h.points?.[0]));
        if (matches.length !== 1) continue;
        const hand = matches[0], wrist = hand.points[0], time = hand.frameTime ?? now;
        if (now - time > 160) continue;
        const own = before.get(side), other = before.get(side === 'Left' ? 'Right' : 'Left');
        if (own && distance(wrist,own.wrist) > maxStep) continue;
        if (other && distance(wrist,other.wrist) < 0.12 && (!own || distance(wrist,other.wrist)+0.04 < distance(wrist,own.wrist))) continue;
        let track = tracks.get(side);
        if (!track) { track = { id: ++serial, since: time, time, wrist }; tracks.set(side, track); }
        if (time > track.time) {
          if (time - track.time > 160) track.since = time;
          track.time = time; track.wrist = wrist;
        }
        if (time - track.since >= acquireMs) out.push({ ...hand, id: track.id });
      }
      return out;
    },
  };
}

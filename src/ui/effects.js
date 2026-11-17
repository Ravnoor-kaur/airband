// Hit effects. Built by Moutushi. Simple expanding ring for now.
const hits = [];
const LIFETIME = 300; // ms

// x and y in 0–1 screen units
export function showHit(x, y, color = "#ffb84d") {
  hits.push({ x, y, color, born: performance.now() });
}

export function drawEffects(ctx, now, reducedMotion = false) {
  const { width: w, height: h } = ctx.canvas;
  for (let i = hits.length - 1; i >= 0; i--) {
    const hit = hits[i];
    const t = (now - hit.born) / LIFETIME;
    if (t >= 1) { hits.splice(i, 1); continue; }
    if (reducedMotion) continue;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = hit.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(hit.x * w, hit.y * h, 20 + t * 60, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

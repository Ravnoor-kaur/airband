// Shared instrument template. Every instrument file exports createInstrument({...}).
//
//   start()             called when the player switches to this instrument
//   update(hands, now)  called every frame: detect hits and call playSound / playNote
//   draw(ctx)           draw pads, keys or strings (ctx is NOT mirrored; points already are)
//   stop()              called when switching away: release any held notes
//
// Points are 0–1, so multiply by ctx.canvas.width / height to draw.
export function createInstrument(def) {
  return {
    label: def.name,
    start() {},
    update() {},
    draw() {},
    stop() {},
    ...def,
  };
}

// Placeholder text for instruments that aren't built yet.
export function drawComingSoon(ctx, text) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "rgba(244, 238, 252, 0.85)";
  ctx.font = `600 ${Math.round(h / 18)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(text, w / 2, h / 2);
  ctx.textAlign = "start";
}

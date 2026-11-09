// Air theremin. Built by Moutushi. See the work plan for the full task list.
import { createInstrument, drawComingSoon } from "./instrument.js";

export default createInstrument({
  name: "theremin",
  start() {},
  update(hands, now) {
    // TODO
  },
  draw(ctx) {
    drawComingSoon(ctx, "Theremin isn’t built yet");
  },
  stop() {
    // TODO: release any held notes
  },
});

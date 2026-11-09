// Air guitar. Built by Ishaq. See the work plan for the full task list.
import { createInstrument, drawComingSoon } from "./instrument.js";

export default createInstrument({
  name: "guitar",
  start() {},
  update(hands, now) {
    // TODO
  },
  draw(ctx) {
    drawComingSoon(ctx, "Guitar isn’t built yet");
  },
  stop() {
    // TODO: release any held notes
  },
});

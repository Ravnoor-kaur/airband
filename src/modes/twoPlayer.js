// Two-player mode. Built by Tanveer.
// Splits hands into players by which half of the screen they're on.
export function assignPlayers(hands) {
  return {
    left: hands.filter((h) => h.points[0].x < 0.5),
    right: hands.filter((h) => h.points[0].x >= 0.5),
  };
}

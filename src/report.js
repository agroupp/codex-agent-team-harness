// Turns a track, its stats and today's conditions into a status.
export const STEEP_GRADE_PCT = 15;

export function assess(track, stats, cond = {}) {
  if (cond.closed) return { status: "closed", note: cond.reason ?? "closed by operator" };
  if (stats.maxGradePct >= STEEP_GRADE_PCT) {
    return { status: "steep", note: `max grade ${stats.maxGradePct.toFixed(0)}%` };
  }
  return { status: "open", note: "" };
}

export function formatRow(track, stats, result) {
  return [
    track.name.padEnd(14),
    stats.distanceKm.toFixed(2).padStart(5),
    String(stats.gainM).padStart(5),
    "  " + result.status.padEnd(7),
    result.note,
  ].join(" ").trimEnd();
}

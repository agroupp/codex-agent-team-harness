// CLI logic, kept out of bin/ so tests can call it without spawning a process.
import { readFileSync } from "node:fs";
import { parseGpx, trackStats } from "./gpx.js";
import { loadConditions, conditionsFor } from "./feed.js";
import { assess, formatRow } from "./report.js";

export const USAGE = "usage: trailcheck --feed <conditions.json> <track.gpx>...";

export function run(args) {
  const feedAt = args.indexOf("--feed");
  if (feedAt === -1 || args.length < feedAt + 3) throw new Error(USAGE);
  const feed = loadConditions(args[feedAt + 1]);
  const files = args.filter((_, i) => i !== feedAt && i !== feedAt + 1);
  const lines = [`conditions for ${feed.date}`, `${"trail".padEnd(14)} ${"km".padStart(5)} ${"gain".padStart(5)}   status  note`];
  for (const file of files) {
    const track = parseGpx(readFileSync(file, "utf8"));
    const stats = trackStats(track.points);
    lines.push(formatRow(track, stats, assess(track, stats, conditionsFor(feed, track.name))));
  }
  return lines.join("\n");
}

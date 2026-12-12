#!/usr/bin/env node
// Usage: trailcheck --feed <conditions.json> <track.gpx>...
import { run, USAGE } from "../src/cli.js";

try {
  console.log(run(process.argv.slice(2)));
} catch (err) {
  console.error(err.message === USAGE ? USAGE : `trailcheck: ${err.message}`);
  process.exit(2);
}

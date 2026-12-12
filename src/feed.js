// Conditions feed: a JSON snapshot keyed by trail name.
// The CLI reads a local file. A live feed would be fetched and saved first.
import { readFileSync } from "node:fs";

export function loadConditions(path) {
  const feed = JSON.parse(readFileSync(path, "utf8"));
  if (typeof feed.date !== "string" || typeof feed.trails !== "object") {
    throw new Error(`${path}: expected { date, trails }`);
  }
  return feed;
}

export function conditionsFor(feed, trailName) {
  return feed.trails[trailName] ?? {};
}

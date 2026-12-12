// Minimal GPX 1.1 reader: one <trk>, its <name>, <type> and <trkpt> points.
const R = 6371000; // Earth radius in meters

export function parseGpx(xml) {
  const trk = xml.match(/<trk>([\s\S]*?)<\/trk>/);
  if (!trk) throw new Error("GPX has no <trk>");
  const name = trk[1].match(/<name>([^<]+)<\/name>/)?.[1].trim() ?? "unnamed";
  const surface = trk[1].match(/<type>([^<]+)<\/type>/)?.[1].trim() ?? "unknown";
  const points = [...trk[1].matchAll(/<trkpt lat="([-\d.]+)" lon="([-\d.]+)">\s*<ele>([-\d.]+)<\/ele>/g)]
    .map(([, lat, lon, ele]) => ({ lat: Number(lat), lon: Number(lon), ele: Number(ele) }));
  if (points.length < 2) throw new Error(`GPX track "${name}" needs at least 2 points`);
  return { name, surface, points };
}

function distanceM(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function trackStats(points) {
  let distance = 0, gain = 0, maxGradePct = 0;
  for (let i = 1; i < points.length; i++) {
    const d = distanceM(points[i - 1], points[i]);
    const rise = points[i].ele - points[i - 1].ele;
    distance += d;
    if (rise > 0) gain += rise;
    if (d > 0) maxGradePct = Math.max(maxGradePct, Math.abs(rise / d) * 100);
  }
  return { distanceKm: distance / 1000, gainM: Math.round(gain), maxGradePct };
}

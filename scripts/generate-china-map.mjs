import fs from 'node:fs';

// Build-time geometry only. The portfolio never requests a remote map service.
const source = '.visual/2026-11-03-geography/china-source.geojson';
const data = JSON.parse(fs.readFileSync(source, 'utf8'));
const mercator = latitude => Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360));
const scale = 560 / ((135.1 - 73.4) * Math.PI / 180);
const project = ([longitude, latitude]) => [20 + (longitude - 73.4) * Math.PI / 180 * scale, 18 + (mercator(53.7) - mercator(latitude)) * scale];
const inset = ([longitude, latitude]) => [477 + (longitude - 105) * 4.7, 316 + (24 - latitude) * 4.7];
function distance(point, start, end) {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const t = Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(point[0] - start[0] - t * dx, point[1] - start[1] - t * dy);
}
function simplify(points, tolerance = .035) {
  if (points.length <= 4) return points;
  let max = 0, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distance(points[i], points[0], points.at(-1));
    if (d > max) { max = d; index = i; }
  }
  if (max <= tolerance) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}
const path = (polygons, projection) => polygons.flatMap(polygon => polygon.map(ring => {
  let points = simplify(ring);
  if (points.length < 4) points = ring;
  return points.map((point, i) => `${i ? 'L' : 'M'}${projection(point).map(value => value.toFixed(1)).join(',')}`).join('') + 'Z';
})).join('');
const regions = data.features.map(feature => {
  const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  return { code: String(feature.properties.adcode), name: feature.properties.name, path: path(polygons, project), inset: path(polygons, inset) };
});
const places = [
  { slug: 'shanxi-trip', code: '140000' },
  { slug: 'hangzhou-trip', code: '330000' },
  { slug: 'tianjin-trip', code: '120000' },
  { slug: 'zhengzhou-trip', code: '410000' },
  { slug: 'grassland-horseback', code: '150000' },
  { slug: 'hangzhou-return-trip', code: '330000' },
  { slug: 'hainan-trip', code: '460000' },
];
const visitedCodes = [...new Set([...places.map(place => place.code), '110000', '130000'])];
fs.writeFileSync('src/china-map.json', JSON.stringify({ source: 'https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json', viewBox: '0 0 600 450', regions, places, visitedCodes }));
console.log(`Saved ${regions.length} geographic features, ${places.length} destinations.`);
